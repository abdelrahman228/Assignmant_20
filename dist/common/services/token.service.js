"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TokenService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const config_1 = require("../../config/config");
const enums_1 = require("../enums");
const repository_1 = require("../../DB/repository");
const redis_service_1 = require("./redis.service");
const exceptions_1 = require("../exceptions");
const mongoose_1 = require("mongoose");
const node_crypto_1 = require("node:crypto");
class TokenService {
    userRspository;
    redis;
    constructor() {
        this.userRspository = new repository_1.UserRepository();
        this.redis = redis_service_1.redisService;
    }
    sign = async ({ payload, secret = config_1.USER_ACCESS_TOKEN_SIGNATURE, options }) => {
        return jsonwebtoken_1.default.sign(payload, secret, options);
    };
    verify = async ({ token, secret = config_1.USER_ACCESS_TOKEN_SIGNATURE, options }) => {
        return jsonwebtoken_1.default.verify(token, secret);
    };
    detectSignatureLevel = async (role) => {
        let signatuers;
        switch (role) {
            case enums_1.RoleEnum.ADMIN:
                signatuers = {
                    accessSignature: config_1.SYSTEM_ACCESS_TOKEN_SIGNATURE,
                    refreshSignature: config_1.SYSTEM_REFRESH_TOKEN_SIGNATURE
                };
                break;
            default:
                signatuers = {
                    accessSignature: config_1.USER_ACCESS_TOKEN_SIGNATURE,
                    refreshSignature: config_1.USER_REFRESH_TOKEN_SIGNATURE
                };
                break;
        }
        return signatuers;
    };
    getSignature = async (tokenType = enums_1.TokenTypeEnum.ACCESS, signatuerLevel) => {
        const signatueres = await this.detectSignatureLevel(signatuerLevel);
        let signatuere;
        switch (tokenType) {
            case enums_1.TokenTypeEnum.REFRESH:
                signatuere = signatueres.refreshSignature;
                break;
            default:
                signatuere = signatueres.accessSignature;
                break;
        }
        return signatuere;
    };
    decodeToken = async ({ token, tokenType = enums_1.TokenTypeEnum.ACCESS }) => {
        const decoded = jsonwebtoken_1.default.decode(token);
        if (!decoded?.aud?.length) {
            throw new exceptions_1.BadRequestException("Fail to decoded this token aud is required");
        }
        console.log({ decoded });
        const [tokenApproach, signatureLevel] = decoded.aud;
        console.log({ tokenApproach, signatureLevel });
        if (tokenApproach == undefined || signatureLevel == undefined) {
            throw new exceptions_1.BadRequestException(`Missing token audiance`);
        }
        if (tokenType != tokenApproach) {
            throw new exceptions_1.BadRequestException(`Invalid Token approach only ${tokenType} allowed for this endpoin`);
        }
        if (decoded.jti && await this.redis.get(this.redis.revokeTokenKey({ userID: decoded.sub, jti: decoded.jti }))) {
            throw new exceptions_1.UnauthorizedException("Invalid login session");
        }
        const secret = await this.getSignature(tokenApproach, signatureLevel);
        console.log({ secret });
        const verifyedData = await this.verify({ token, secret });
        if (!verifyedData?.sub) {
            throw new exceptions_1.BadRequestException("Invalid token payload ");
        }
        const user = await this.userRspository.findOne({
            filter: {
                _id: mongoose_1.Types.ObjectId.createFromHexString(verifyedData.sub),
                paranoid: false
            }
        });
        if (!user) {
            throw new exceptions_1.NotFoundException("Not Register account");
        }
        if (user.changeCrdentialsTime && user.changeCrdentialsTime?.getTime() >= (decoded.iat || 0) * 1000) {
            throw new exceptions_1.UnauthorizedException("Invalid login session");
        }
        return { user, decoded };
    };
    createLoginCredentials = async (user, issuer) => {
        const { accessSignature, refreshSignature } = await this.detectSignatureLevel(user.role);
        const jwtid = (0, node_crypto_1.randomUUID)();
        const access_token = await this.sign({
            payload: { sub: user._id },
            secret: accessSignature,
            options: {
                issuer,
                audience: [enums_1.TokenTypeEnum.ACCESS, user.role],
                expiresIn: config_1.ACCESS_TOKEN_EXPIRES_IN,
                jwtid
            }
        });
        const refresh_token = await this.sign({
            payload: { sub: user._id },
            secret: refreshSignature,
            options: {
                issuer,
                audience: [enums_1.TokenTypeEnum.REFRESH, user.role],
                expiresIn: config_1.REFRESH_TOKEN_EXPIRES_IN,
                jwtid
            }
        });
        return { access_token, refresh_token };
    };
    creatRevokeToken = async ({ userID, jti, ttl }) => {
        await this.redis.set({
            key: this.redis.revokeTokenKey({ userID, jti }),
            value: jti,
            ttl
        });
        return;
    };
}
exports.TokenService = TokenService;
