"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const services_1 = require("../../common/services");
const enums_1 = require("../../common/enums");
const config_1 = require("../../config/config");
const exceptions_1 = require("../../common/exceptions");
const repository_1 = require("../../DB/repository");
const security_1 = require("../../common/utils/security");
class UserService {
    tokenService;
    redis;
    userRepository;
    s3;
    constructor() {
        this.tokenService = new services_1.TokenService();
        this.redis = services_1.redisService;
        this.userRepository = new repository_1.UserRepository();
        this.s3 = services_1.s3Service;
    }
    async profileCoverImages(files, user) {
        const oldUrls = user.profileCoverPictures;
        const urls = await this.s3.uploadAssets({
            files,
            path: `Users/${user._id.toString()}/profile/Cover`,
            storageApproach: enums_1.StorageApproachEnum.DISK,
            uploadApproach: enums_1.UploadApproachEnum.LARGE
        });
        user.profileCoverPictures = urls;
        await user.save();
        if (oldUrls?.length) {
            await this.s3.deleteAssets({
                Keys: oldUrls.map(ele => { return { Key: ele }; })
            });
        }
        return user.toJSON();
    }
    async profileImage({ ContentType, Originalname }, user) {
        const oldPic = user.profilePictures;
        const { url, key } = await this.s3.createPreSignedUploadLink({
            path: `Users/${user._id.toString()}/profile`,
            ContentType,
            Originalname
        });
        user.profilePictures = key;
        await user.save();
        if (oldPic) {
            await this.s3.deleteAsset({ Key: oldPic });
        }
        return { user, url };
    }
    async profile(user) {
        return user.toJSON();
    }
    async getProfile(userId) {
        const user = await this.userRepository.findOne({
            filter: { _id: new mongoose_1.Types.ObjectId(userId) }
        });
        if (!user)
            throw new exceptions_1.NotFoundException("User not found");
        return user.toJSON();
    }
    async updateProfile(body, user) {
        if (body.username && body.username !== user.username) {
            const exists = await this.userRepository.findOne({
                filter: { username: body.username }
            });
            if (exists)
                throw new exceptions_1.ConflictException("Username already taken");
            user.username = body.username;
        }
        if (body.phone)
            user.phone = await (0, security_1.generateEncryption)(body.phone);
        if (body.gender)
            user.gender = body.gender;
        if (body.DOB)
            user.DOB = body.DOB;
        if (body.password) {
            const { oldPassword, newPassword } = body.password;
            const isMatch = await (0, security_1.compareHash)({ plainText: oldPassword, cipherText: user.password });
            if (!isMatch)
                throw new exceptions_1.BadRequestException("Old password is incorrect");
            user.password = await (0, security_1.generateHash)({ plainText: newPassword });
            user.changeCrdentialsTime = new Date();
        }
        await user.save();
        return user.toJSON();
    }
    async softDelete(user) {
        if (user.deletedAt) {
            throw new exceptions_1.ConflictException("Account is already deactivated");
        }
        user.deletedAt = new Date();
        await user.save();
        await this.redis.deletKey(await this.redis.keys(this.redis.baseRevokeTokenKey(user._id.toString())));
    }
    async hardDelete(userId) {
        const user = await this.userRepository.findOne({
            filter: { _id: userId, deletedAt: { $exists: true }, paranoid: false }
        });
        if (!user) {
            throw new exceptions_1.NotFoundException("User not found");
        }
        if (!user.deletedAt) {
            throw new exceptions_1.ConflictException("Soft delete the account first before hard delete");
        }
        await this.userRepository.findByIdAndDelete({ _id: userId });
        await this.redis.deletKey(await this.redis.keys(this.redis.baseRevokeTokenKey(userId.toString())));
    }
    async logout({ flag }, uesr, { jti, iat, sub }) {
        let status = 200;
        switch (flag) {
            case enums_1.LogoutEnum.ALL:
                uesr.changeCrdentialsTime = new Date();
                await uesr.save();
                await this.redis.deletKey(await this.redis.keys(this.redis.baseRevokeTokenKey(sub)));
                break;
            default:
                await this.tokenService.creatRevokeToken({
                    userID: sub,
                    jti,
                    ttl: iat + config_1.REFRESH_TOKEN_EXPIRES_IN
                });
                status = 201;
                break;
        }
        return status;
    }
    async rotateToken(uesr, { sub, jti, iat }, issuer) {
        if ((iat + config_1.ACCESS_TOKEN_EXPIRES_IN) * 1000 >= Date.now() + (30000)) {
            throw new exceptions_1.ConflictException("current access token still valid");
        }
        this.tokenService.creatRevokeToken({
            userID: sub,
            jti,
            ttl: iat + config_1.REFRESH_TOKEN_EXPIRES_IN
        });
        return await this.tokenService.createLoginCredentials(uesr, issuer);
    }
    async deleteprofile(uesr) {
        const account = await this.userRepository.deleteOne({ filter: { _id: uesr._id, force: true } });
        if (!account.deletedCount) {
            throw new exceptions_1.NotFoundException("Invalid account");
        }
        await this.s3.deleteFolderByPrefix({ Prefix: `Users/${uesr._id.toString()}` });
        return account;
    }
}
exports.default = new UserService();
