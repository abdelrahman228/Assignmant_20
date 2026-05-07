import { HydratedDocument, Types } from "mongoose";
import { IUser } from "../../common/interfaces";
import { redisService, RedisService, s3Service, S3Service, TokenService } from "../../common/services";
import { GenderEnum, LogoutEnum, StorageApproachEnum, UploadApproachEnum } from "../../common/enums";
import { ACCESS_TOKEN_EXPIRES_IN, REFRESH_TOKEN_EXPIRES_IN } from "../../config/config";
import { BadRequestException, ConflictException, NotFoundException } from "../../common/exceptions";
import { UserRepository } from "../../DB/repository";
import { compareHash, generateEncryption, generateHash } from "../../common/utils/security";



class UserService {
    private readonly tokenService: TokenService
    private readonly redis: RedisService
    private readonly userRepository: UserRepository;
    private readonly s3: S3Service
    constructor() {
        this.tokenService = new TokenService()
        this.redis = redisService
        this.userRepository = new UserRepository();
        this.s3 = s3Service
    }

    async profileCoverImages(files: Express.Multer.File[], user: HydratedDocument<IUser>) {
        const oldUrls = user.profileCoverPictures
        const urls = await this.s3.uploadAssets({
            files,
            path: `Users/${user._id.toString()}/profile/Cover`,
            storageApproach: StorageApproachEnum.DISK,
            uploadApproach: UploadApproachEnum.LARGE
        })
        user.profileCoverPictures = urls
        await user.save()

        if (oldUrls?.length) {
            await this.s3.deleteAssets({
                Keys: oldUrls.map(ele => { return { Key: ele } })
            })
        }

        return user.toJSON()
    }

    async profileImage({ ContentType, Originalname }: { ContentType: string, Originalname: string }, user: HydratedDocument<IUser>): Promise<{ user: IUser, url: string }> {
        const oldPic = user.profilePictures
        const { url, key } = await this.s3.createPreSignedUploadLink({
            path: `Users/${user._id.toString()}/profile`,
            ContentType,
            Originalname
        })
        user.profilePictures = key as string
        await user.save()

        if (oldPic) {
            await this.s3.deleteAsset({ Key: oldPic })
        }
        return { user, url }
    }

    async profile(user: HydratedDocument<IUser>): Promise<any> {
        return user.toJSON()
    }
    

    //****** */
    async getProfile(userId: string): Promise<IUser> {
        const user = await this.userRepository.findOne({
            filter: { _id: new Types.ObjectId(userId) }
        });

        if (!user) throw new NotFoundException("User not found");

        return user.toJSON();
    }

    async updateProfile(
        body: {
            username?: string;
            phone?: string;
            gender?: GenderEnum;
            DOB?: Date;
            password?: {
                oldPassword: string;
                newPassword: string;
                confirmPassword: string;
            };
        },
        user: HydratedDocument<IUser>
    ): Promise<IUser> {

        if (body.username && body.username !== user.username) {
            const exists = await this.userRepository.findOne({
                filter: { username: body.username }
            });
            if (exists) throw new ConflictException("Username already taken");
            user.username = body.username;
        }

        if (body.phone) user.phone = await generateEncryption(body.phone);
        if (body.gender) user.gender = body.gender;
        if (body.DOB) user.DOB = body.DOB;
        if (body.password) {
            const { oldPassword, newPassword } = body.password;

            const isMatch = await compareHash({ plainText: oldPassword, cipherText: user.password });
            if (!isMatch) throw new BadRequestException("Old password is incorrect");

            user.password = await generateHash({ plainText: newPassword });
            user.changeCrdentialsTime = new Date();
        }

        await user.save();
        return user.toJSON();
    }

    async softDelete(user: HydratedDocument<IUser>): Promise<void> {
        if (user.deletedAt) {
            throw new ConflictException("Account is already deactivated");
        }
        user.deletedAt = new Date();
        await user.save();

        await this.redis.deletKey(
            await this.redis.keys(this.redis.baseRevokeTokenKey(user._id.toString()))
        );
    }

    async hardDelete(userId: Types.ObjectId): Promise<void> {
        const user = await this.userRepository.findOne({
            filter: { _id: userId, deletedAt: { $exists: true }, paranoid: false }
        });

        if (!user) {
            throw new NotFoundException("User not found");
        }
        if (!user.deletedAt) {
            throw new ConflictException("Soft delete the account first before hard delete");
        }

        await this.userRepository.findByIdAndDelete({ _id: userId });

        await this.redis.deletKey(
            await this.redis.keys(this.redis.baseRevokeTokenKey(userId.toString()))
        );
    }
    //***** */

    async logout({ flag }: { flag: LogoutEnum }, uesr: HydratedDocument<IUser>, { jti, iat, sub }: { jti: string, iat: number, sub: string }): Promise<number> {
        let status = 200
        switch (flag) {
            case LogoutEnum.ALL:
                uesr.changeCrdentialsTime = new Date()
                await uesr.save()

                await this.redis.deletKey(await this.redis.keys(this.redis.baseRevokeTokenKey(sub)))
                break;
            default:
                await this.tokenService.creatRevokeToken({
                    userID: sub,
                    jti,
                    ttl: iat + REFRESH_TOKEN_EXPIRES_IN
                })
                status = 201
                break;
        }
        return status
    }

    async rotateToken(uesr: HydratedDocument<IUser>, { sub, jti, iat }: { jti: string, iat: number, sub: string }, issuer: string) {
        if ((iat + ACCESS_TOKEN_EXPIRES_IN) * 1000 >= Date.now() + (30000)) {
            throw new ConflictException("current access token still valid")
        }
        this.tokenService.creatRevokeToken({
            userID: sub,
            jti,
            ttl: iat + REFRESH_TOKEN_EXPIRES_IN
        })
        return await this.tokenService.createLoginCredentials(uesr, issuer)
    }


    async deleteprofile(uesr: HydratedDocument<IUser>) {
        const account = await this.userRepository.deleteOne({ filter: { _id: uesr._id, force: true } })
        if (!account.deletedCount) {
            throw new NotFoundException("Invalid account")
        }
        await this.s3.deleteFolderByPrefix({ Prefix: `Users/${uesr._id.toString()}` })

        return account
    }

}

export default new UserService()
