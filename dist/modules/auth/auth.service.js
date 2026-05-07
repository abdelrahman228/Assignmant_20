"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthnticationService = void 0;
const exceptions_1 = require("../../common/exceptions");
const repository_1 = require("../../DB/repository");
const security_1 = require("../../common/utils/security");
const email_1 = require("../../common/utils/email");
const services_1 = require("../../common/services");
const enums_1 = require("../../common/enums");
const otp_1 = require("../../common/utils/otp");
const google_auth_library_1 = require("google-auth-library");
const config_1 = require("../../config/config");
class AuthnticationService {
    userRepository;
    notificationService;
    redis;
    tokenService;
    constructor() {
        this.userRepository = new repository_1.UserRepository();
        this.notificationService = services_1.notificationService;
        this.tokenService = new services_1.TokenService();
        this.redis = services_1.redisService;
    }
    async login({ email, password, FCM }, issuer) {
        const user = await this.userRepository.findOne({
            filter: {
                email,
                provider: enums_1.ProviderEnum.SYSTEM,
                confirmEmail: { $exists: true }
            },
        });
        if (!user) {
            throw new exceptions_1.NotFoundException('invalid login credentials ');
        }
        if (!await (0, security_1.compareHash)({ plainText: password, cipherText: user.password })) {
            throw new exceptions_1.NotFoundException('invalid login credentials ');
        }
        if (FCM) {
            await this.redis.addFCM(user._id, FCM);
            const tokens = await this.redis.getFCMs(user._id);
            if (tokens?.length) {
                await this.notificationService.sendNotifications({ tokens, data: { title: "Login", body: `New login ${new Date()}` } });
            }
        }
        return await this.tokenService.createLoginCredentials(user, issuer);
    }
    async sendEamilOtp({ email, subject, title }) {
        const isBloKedTTL = await this.redis.ttl(this.redis.otpBlockKey({ email, subject }));
        if (isBloKedTTL > 0) {
            throw new exceptions_1.BadRequestException(`You have reached max request trail count please try again later after ${isBloKedTTL} seconds`);
        }
        const remainingOtpTTL = await this.redis.ttl(this.redis.otpKye({ email, subject }));
        if (remainingOtpTTL > 0) {
            throw new exceptions_1.BadRequestException(`OTP already sent, please try again after ${remainingOtpTTL} seconds`);
        }
        const maxTrial = Number(await this.redis.get(this.redis.otpMaxRequestKye({ email, subject }))) || 0;
        if (maxTrial >= 3) {
            await this.redis.set({
                key: this.redis.otpBlockKey({ email, subject }),
                value: 1,
                ttl: 7 * 60
            });
            throw new exceptions_1.BadRequestException("You have reached max trail");
        }
        const code = (0, otp_1.createRandomOtp)();
        await this.redis.set({
            key: this.redis.otpKye({ email, subject }),
            value: await (0, security_1.generateHash)({ plainText: `${code}` }),
            ttl: 120
        });
        await (0, email_1.sendEmail)({
            to: email,
            subject,
            html: (0, email_1.emailTemplate)({ code, title })
        });
        await this.redis.incr(this.redis.otpMaxRequestKye({ email, subject }));
    }
    async signup({ email, username, password, phone }) {
        const checkUserExists = await this.userRepository.findOne({
            filter: { email },
            projection: "email",
            options: { lean: true }
        });
        if (checkUserExists) {
            throw new exceptions_1.ConflictException("Email already exists");
        }
        const user = await this.userRepository.createOne({
            data: {
                email,
                username,
                password,
                phone: phone ? await (0, security_1.generateEncryption)(phone) : undefined
            }
        });
        if (!user) {
            throw new exceptions_1.BadRequestException("Fail");
        }
        await this.sendEamilOtp({ email, subject: enums_1.EmailEnum.CONFIRM_EMAIL, title: "verify Email" });
        return user.toJSON();
    }
    async confirmEmail({ email, otp }) {
        const hashOtp = await this.redis.get(this.redis.otpKye({ email, subject: enums_1.EmailEnum.CONFIRM_EMAIL }));
        if (!hashOtp) {
            throw new exceptions_1.NotFoundException('Expired otp');
        }
        const account = await this.userRepository.findOne({
            filter: { email, confirmEmail: { $exists: false }, provider: enums_1.ProviderEnum.SYSTEM }
        });
        if (!account) {
            return new exceptions_1.NotFoundException('Fail to find matching accont ');
        }
        if (!await (0, security_1.compareHash)({ plainText: otp, cipherText: hashOtp })) {
            throw new exceptions_1.ConflictException("Invalid otp");
        }
        account.confirmEmail = new Date();
        await account.save();
        await this.redis.deletKey(await this.redis.keys(this.redis.otpKye({ email })));
        return;
    }
    async reSendConfirmEmail({ email }) {
        const account = await this.userRepository.findOne({
            filter: { email, confirmEmail: { $exists: false }, provider: enums_1.ProviderEnum.SYSTEM }
        });
        if (!account) {
            throw new exceptions_1.NotFoundException('Fail to find matching accont ');
        }
        await this.sendEamilOtp({ email, subject: enums_1.EmailEnum.CONFIRM_EMAIL, title: "verify Email" });
        return;
    }
    async varifyGoogleAccount(idToken) {
        const client = new google_auth_library_1.OAuth2Client();
        const ticket = await client.verifyIdToken({
            idToken,
            audience: config_1.CLIENT_IDS,
        });
        const payload = ticket.getPayload();
        if (!payload?.email_verified) {
            throw new exceptions_1.BadRequestException("Fail to verfy this account with google");
        }
        return payload;
    }
    async loginWithGmail(idToken, issuer) {
        const payload = await this.varifyGoogleAccount(idToken);
        const user = await this.userRepository.findOne({
            filter: {
                email: payload.email,
                provider: enums_1.ProviderEnum.GOOGLE
            }
        });
        if (!user) {
            throw new exceptions_1.NotFoundException('invalid login credentials or invalid login approach');
        }
        return await this.tokenService.createLoginCredentials(user, issuer);
    }
    async signupWithGmail(idToken, issuer) {
        const payload = await this.varifyGoogleAccount(idToken);
        const checkUserExist = await this.userRepository.findOne({
            filter: {
                email: payload.email,
            }
        });
        if (checkUserExist) {
            if (checkUserExist.provider != enums_1.ProviderEnum.GOOGLE) {
                throw new exceptions_1.ConflictException("Invalid account provider");
            }
            return { status: 200, Credentials: await this.loginWithGmail(idToken, issuer) };
        }
        const user = await this.userRepository.createOne({
            data: {
                firstName: payload.given_name,
                lastName: payload.family_name,
                email: payload.email,
                profilePictures: payload.picture,
                confirmEmail: new Date(),
                provider: enums_1.ProviderEnum.GOOGLE
            }
        });
        return { status: 201, Credentials: await this.tokenService.createLoginCredentials(user, issuer) };
    }
    async requestForgotPasswordOTP(email) {
        const account = await this.userRepository.findOne({
            filter: {
                email,
                confirmEmail: { $exists: true },
                provider: enums_1.ProviderEnum.SYSTEM
            }
        });
        if (!account) {
            throw new exceptions_1.NotFoundException('Invalid accunt ');
        }
        await this.sendEamilOtp({ email, subject: enums_1.EmailEnum.FORGOT_PASSWORD, title: "verify code" });
        return;
    }
    async verifyForgotPasswordOTP({ email, otp }) {
        const hashOtp = await this.redis.get(this.redis.otpKye({ email, subject: enums_1.EmailEnum.FORGOT_PASSWORD }));
        if (!hashOtp) {
            throw new exceptions_1.NotFoundException('Expired otp');
        }
        if (!await (0, security_1.compareHash)({ plainText: otp, cipherText: hashOtp })) {
            throw new exceptions_1.ConflictException("Invalid otp");
        }
        return;
    }
    async resetForgotPasswordOtp({ email, otp, password }) {
        await this.verifyForgotPasswordOTP({ email, otp });
        const user = await this.userRepository.findOneAndUpdate({
            filter: {
                email,
                confirmEmail: { $exists: true },
                provider: enums_1.ProviderEnum.SYSTEM
            },
            update: {
                password: await (0, security_1.generateHash)({ plainText: password }),
                changeCredentialsTime: new Date()
            }
        });
        if (!user) {
            throw new exceptions_1.NotFoundException('Account not found');
        }
        const otpKeys = await this.redis.keys(this.redis.otpKye({ email, subject: enums_1.EmailEnum.FORGOT_PASSWORD }));
        const tokenKeys = await this.redis.keys(this.redis.baseRevokeTokenKey(user._id));
        await this.redis.deletKey([...tokenKeys, ...otpKeys]);
        return;
    }
}
exports.AuthnticationService = AuthnticationService;
exports.default = new AuthnticationService();
