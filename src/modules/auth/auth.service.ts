import { ConfirmEmailDto, LoginDto, ResendConfirmEmailDto, SignUpDto } from "./auth.dto";
import { IUser } from "../../common/interfaces";
import { BadRequestException, ConflictException, NotFoundException } from "../../common/exceptions";
import { UserRepository } from "../../DB/repository";
import { compareHash, generateEncryption, generateHash } from "../../common/utils/security";
import { emailTemplate, sendEmail } from "../../common/utils/email";
import { notificationService, NotificationService, redisService, RedisService, TokenService } from "../../common/services";
import { EmailEnum, ProviderEnum } from "../../common/enums";
import { createRandomOtp } from "../../common/utils/otp";
import { ILoginResponse } from "./auth.entity";
import { OAuth2Client, TokenPayload } from "google-auth-library";
import { CLIENT_IDS } from "../../config/config";


export class AuthnticationService {
    private readonly userRepository: UserRepository;
    private readonly notificationService: NotificationService;
    private readonly redis: RedisService
    private readonly tokenService: TokenService
    constructor() {
        this.userRepository = new UserRepository();
        this.notificationService =notificationService;
        this.tokenService = new TokenService();
        this.redis = redisService;
    }


    public async login({ email, password, FCM }:LoginDto, issuer: string): Promise<ILoginResponse> {

        const user = await this.userRepository.findOne({
            filter: {
                email,
                provider: ProviderEnum.SYSTEM,
                confirmEmail: { $exists: true }
            },
        });
        if (!user) {
            throw new NotFoundException('invalid login credentials ')
        }
        if (! await compareHash({ plainText: password, cipherText: user.password })) {
            throw new NotFoundException('invalid login credentials ')
        }
        if (FCM) {
            await this.redis.addFCM(user._id, FCM)
            const tokens = await this.redis.getFCMs(user._id)
            if (tokens?.length) {
            await this.notificationService.sendNotifications({ tokens, data: { title: "Login", body: `New login ${new Date()}` } })
            }
        }

        return await this.tokenService.createLoginCredentials(user, issuer)
    }

    private async sendEamilOtp({ email, subject, title }: { email: string, subject: EmailEnum, title: string }) {
        const isBloKedTTL = await this.redis.ttl(this.redis.otpBlockKey({ email, subject }))
        if (isBloKedTTL > 0) {
            throw new BadRequestException(`You have reached max request trail count please try again later after ${isBloKedTTL} seconds`)
        }


        const remainingOtpTTL = await this.redis.ttl(this.redis.otpKye({ email, subject }))
        if (remainingOtpTTL > 0) {
            throw new BadRequestException(`OTP already sent, please try again after ${remainingOtpTTL} seconds`)
        }

        const maxTrial = Number(await this.redis.get(this.redis.otpMaxRequestKye({ email, subject }))) || 0
        if (maxTrial >= 3) {
            await this.redis.set({
                key: this.redis.otpBlockKey({ email, subject }),
                value: 1,
                ttl: 7 * 60
            })
            throw new BadRequestException("You have reached max trail")
        }


        const code = createRandomOtp()
        await this.redis.set({
            key: this.redis.otpKye({ email, subject }),
            value: await generateHash({ plainText: `${code}` }),
            ttl: 120
        })

        await sendEmail({
            to: email,
            subject,
            html: emailTemplate({ code, title })
        })

        await this.redis.incr(this.redis.otpMaxRequestKye({ email, subject }))


    }

    public async signup({ email, username, password, phone }: SignUpDto): Promise<IUser> {
        const checkUserExists = await this.userRepository.findOne({
            filter: { email },
            projection: "email",
            options: { lean: true }
        })
        if (checkUserExists) {
            throw new ConflictException("Email already exists")
        }

        const user = await this.userRepository.createOne({
            data: {
                email,
                username,
                password,
                phone: phone ? await generateEncryption(phone) : undefined
            }
        })

        if (!user) {
            throw new BadRequestException("Fail")
        }

        await this.sendEamilOtp({ email, subject: EmailEnum.CONFIRM_EMAIL, title: "verify Email" })


        return user.toJSON()
    }

    public async confirmEmail({ email, otp }: ConfirmEmailDto) {
        const hashOtp = await this.redis.get(this.redis.otpKye({ email, subject: EmailEnum.CONFIRM_EMAIL }))
        if (!hashOtp) {
            throw new NotFoundException('Expired otp')
        }

        const account = await this.userRepository.findOne({

            filter: { email, confirmEmail: { $exists: false }, provider: ProviderEnum.SYSTEM }
        });
        if (!account) {
            return new NotFoundException('Fail to find matching accont ')
        }

        if (!await compareHash({ plainText: otp, cipherText: hashOtp })) {
            throw new ConflictException("Invalid otp")
        }
        account.confirmEmail = new Date();
        await account.save()

        await this.redis.deletKey(await this.redis.keys(this.redis.otpKye({ email })))

        return;
    }

    public async reSendConfirmEmail({ email }: ResendConfirmEmailDto) {

        const account = await this.userRepository.findOne({
            filter: { email, confirmEmail: { $exists: false }, provider: ProviderEnum.SYSTEM }
        });

        if (!account) {
            throw new NotFoundException('Fail to find matching accont ')
        }

        await this.sendEamilOtp({ email, subject: EmailEnum.CONFIRM_EMAIL, title: "verify Email" })

        return;
    }

    private async varifyGoogleAccount(idToken: string): Promise<TokenPayload> {
        const client = new OAuth2Client();
        const ticket = await client.verifyIdToken({
            idToken,
            audience: CLIENT_IDS,
        });
        const payload = ticket.getPayload();
        if (!payload?.email_verified) {
            throw new BadRequestException("Fail to verfy this account with google")
        }
        return payload

    }

    async loginWithGmail(idToken: string, issuer: string) {

        const payload = await this.varifyGoogleAccount(idToken)

        const user = await this.userRepository.findOne({
            filter: {
                email: payload.email as string,
                provider: ProviderEnum.GOOGLE
            }
        })
        if (!user) {
            throw new NotFoundException('invalid login credentials or invalid login approach')
        }

        return await this.tokenService.createLoginCredentials(user, issuer)
    }

    async signupWithGmail(idToken: string, issuer: string) {

        const payload = await this.varifyGoogleAccount(idToken)
        const checkUserExist = await this.userRepository.findOne({
            filter: {
                email: payload.email as string,
            }
        })
        if (checkUserExist) {
            if (checkUserExist.provider != ProviderEnum.GOOGLE) {
                throw new ConflictException("Invalid account provider")
            }

            return { status: 200, Credentials: await this.loginWithGmail(idToken, issuer) }

        }
        const user = await this.userRepository.createOne({
            data: {
                firstName: payload.given_name as string,
                lastName: payload.family_name as string,
                email: payload.email as string,
                profilePictures: payload.picture as string,
                confirmEmail: new Date(),
                provider: ProviderEnum.GOOGLE
            }
        })
        return { status: 201, Credentials: await this.tokenService.createLoginCredentials(user, issuer) }
    }

    async requestForgotPasswordOTP(email: string): Promise<void> {

        const account = await this.userRepository.findOne({
            filter: {
                email,
                confirmEmail: { $exists: true },
                provider: ProviderEnum.SYSTEM
            }
        });
        if (!account) {
            throw new NotFoundException('Invalid accunt ')
        }

        await this.sendEamilOtp({ email, subject: EmailEnum.FORGOT_PASSWORD, title: "verify code" })

        return;
    }

    private async verifyForgotPasswordOTP({ email, otp }: ConfirmEmailDto): Promise<void> {
        const hashOtp = await this.redis.get(this.redis.otpKye({ email, subject: EmailEnum.FORGOT_PASSWORD }))
        if (!hashOtp) {
            throw new NotFoundException('Expired otp')
        }
        if (!await compareHash({ plainText: otp, cipherText: hashOtp })) {
            throw new ConflictException("Invalid otp")
        }

        return;
    }

    async resetForgotPasswordOtp({ email, otp, password }: { email: string, otp: string, password: string }): Promise<void> {

        await this.verifyForgotPasswordOTP({ email, otp })
        const user = await this.userRepository.findOneAndUpdate({
            filter: {
                email,
                confirmEmail: { $exists: true },
                provider: ProviderEnum.SYSTEM
            },
            update: {
                password: await generateHash({ plainText: password }),
                changeCredentialsTime: new Date()
            }
        })
        if (!user) {
            throw new NotFoundException('Account not found');
        }
        const otpKeys = await this.redis.keys(this.redis.otpKye({ email, subject: EmailEnum.FORGOT_PASSWORD }))
        const tokenKeys = await this.redis.keys(this.redis.baseRevokeTokenKey(user._id))
        await this.redis.deletKey([...tokenKeys, ...otpKeys])
        return;
    }

}

export default new AuthnticationService()
