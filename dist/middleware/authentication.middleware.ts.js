"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authentication = void 0;
const exceptions_1 = require("../common/exceptions");
const services_1 = require("../common/services");
const enums_1 = require("../common/enums");
const authentication = (tokenType = enums_1.TokenTypeEnum.ACCESS) => {
    return async (req, res, next) => {
        const tokenService = new services_1.TokenService();
        const [key, credential] = req?.headers?.authorization?.split(" ") || [];
        if (!key || !credential) {
            throw new exceptions_1.UnauthorizedException("Missing authorization");
        }
        switch (key) {
            case 'Basic':
                break;
            case 'Bearer':
                const { user, decoded } = await tokenService.decodeToken({ token: credential, tokenType });
                req.user = user;
                req.decoded = decoded;
                break;
            default:
                break;
        }
        next();
    };
};
exports.authentication = authentication;
