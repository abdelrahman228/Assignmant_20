import jwt, { JwtPayload, SignOptions } from "jsonwebtoken"
import { ACCESS_TOKEN_EXPIRES_IN, REFRESH_TOKEN_EXPIRES_IN, SYSTEM_ACCESS_TOKEN_SIGNATURE, SYSTEM_REFRESH_TOKEN_SIGNATURE, USER_ACCESS_TOKEN_SIGNATURE, USER_REFRESH_TOKEN_SIGNATURE } from "../../config/config"
import { RoleEnum, TokenTypeEnum } from "../enums"
import { UserRepository } from "../../DB/repository"
import { RedisService, redisService } from "./redis.service"
import { BadRequestException, NotFoundException, UnauthorizedException } from "../exceptions"
import { HydratedDocument, Types } from "mongoose"
import { IUser } from "../interfaces"
import { randomUUID } from "node:crypto"

type SignaturesType = { accessSignature: string, refreshSignature: string }
export class TokenService {
    private readonly userRspository: UserRepository
    private readonly redis: RedisService
    constructor() {
        this.userRspository = new UserRepository()
        this.redis = redisService
    }

    sign = async ({
        payload,
        secret = USER_ACCESS_TOKEN_SIGNATURE,
        options
    }: {
        payload: object,
        secret?: string,
        options?: SignOptions
    }): Promise<string> => {
        return jwt.sign(payload, secret, options)
    }

    verify = async ({
        token,
        secret = USER_ACCESS_TOKEN_SIGNATURE,
        options
    }: {
        token: string,
        secret?: string,
        options?: SignOptions
    }): Promise<JwtPayload> => {
        return jwt.verify(token, secret) as JwtPayload
    }

    detectSignatureLevel = async (role: RoleEnum): Promise<SignaturesType> => {
        let signatuers: SignaturesType
        switch (role) {
            case RoleEnum.ADMIN:
                signatuers = {
                    accessSignature: SYSTEM_ACCESS_TOKEN_SIGNATURE,
                    refreshSignature: SYSTEM_REFRESH_TOKEN_SIGNATURE
                }
                break;
            default:
                signatuers = {
                    accessSignature: USER_ACCESS_TOKEN_SIGNATURE,
                    refreshSignature: USER_REFRESH_TOKEN_SIGNATURE
                }
                break;
        }
        return signatuers
    }


    getSignature = async (tokenType = TokenTypeEnum.ACCESS, signatuerLevel: RoleEnum): Promise<string> => {
        const signatueres = await this.detectSignatureLevel(signatuerLevel)
        let signatuere
        switch (tokenType) {
            case TokenTypeEnum.REFRESH:
                signatuere = signatueres.refreshSignature
                break;
            default:
                signatuere = signatueres.accessSignature
                break;
        }
        return signatuere
    }


    decodeToken = async ({ token, tokenType = TokenTypeEnum.ACCESS }: { token: string, tokenType: TokenTypeEnum }): Promise<{
        user: HydratedDocument<IUser>,
        decoded: JwtPayload
    }> => {
        const decoded = jwt.decode(token) as JwtPayload

        if (!decoded?.aud?.length) {
            throw new BadRequestException("Fail to decoded this token aud is required")
        }
        console.log({ decoded });


        const [tokenApproach, signatureLevel] = decoded.aud
        console.log({ tokenApproach, signatureLevel });
        if (tokenApproach == undefined || signatureLevel == undefined) {
            throw new BadRequestException(`Missing token audiance`)
        }

        if (tokenType != tokenApproach as unknown as TokenTypeEnum) {
            throw new BadRequestException(`Invalid Token approach only ${tokenType} allowed for this endpoin`)
        }
        if (decoded.jti && await this.redis.get(this.redis.revokeTokenKey({ userID: decoded.sub as string, jti: decoded.jti }))) {
            throw new UnauthorizedException("Invalid login session")

        }
        const secret = await this.getSignature(tokenApproach as unknown as TokenTypeEnum, signatureLevel as unknown as RoleEnum)
        console.log({ secret });

        const verifyedData = await this.verify({ token, secret })
        if (!verifyedData?.sub) {
            throw new BadRequestException("Invalid token payload ")
        }

        const user = await this.userRspository.findOne({
            filter: {
                _id: Types.ObjectId.createFromHexString(verifyedData.sub as string),
                paranoid: false
                //deletedAt: { $exists: false }

            }
        })
        if (!user) {
            throw new NotFoundException("Not Register account")
        }
        if (user.changeCrdentialsTime && user.changeCrdentialsTime?.getTime() >= (decoded.iat as number || 0) * 1000) {
            throw new UnauthorizedException("Invalid login session")
        }

        return { user, decoded }
    }

    createLoginCredentials = async (user: HydratedDocument<IUser>, issuer: string): Promise<{ access_token: string, refresh_token: string }> => {
        const { accessSignature, refreshSignature } = await this.detectSignatureLevel(user.role);

        const jwtid = randomUUID()
        const access_token = await this.sign({
            payload: { sub: user._id },
            secret: accessSignature,
            options: {
                issuer,
                audience: [TokenTypeEnum.ACCESS as unknown as string, user.role as unknown as string],
                expiresIn: ACCESS_TOKEN_EXPIRES_IN,
                jwtid
            }

        })
        const refresh_token = await this.sign({
            payload: { sub: user._id },
            secret: refreshSignature,
            options: {
                issuer,
                audience: [TokenTypeEnum.REFRESH as unknown as string, user.role as unknown as string],
                expiresIn: REFRESH_TOKEN_EXPIRES_IN,
                jwtid
            }

        })
        return { access_token, refresh_token }
    }

    creatRevokeToken = async ({ userID, jti, ttl }: { userID: Types.ObjectId | string, jti: string, ttl: number }) => {
        await this.redis.set({
            key: this.redis.revokeTokenKey({ userID, jti }),
            value: jti,
            ttl

        })
        return;
    }
}