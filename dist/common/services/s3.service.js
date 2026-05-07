"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.s3Service = exports.S3Service = void 0;
const client_s3_1 = require("@aws-sdk/client-s3");
const config_1 = require("../../config/config");
const node_crypto_1 = require("node:crypto");
const exceptions_1 = require("../exceptions");
const enums_1 = require("../enums");
const node_fs_1 = require("node:fs");
const lib_storage_1 = require("@aws-sdk/lib-storage");
const s3_request_presigner_1 = require("@aws-sdk/s3-request-presigner");
class S3Service {
    clinet;
    constructor() {
        this.clinet = new client_s3_1.S3Client({
            region: config_1.AWS_REGION,
            credentials: {
                accessKeyId: config_1.AWS_ACCESS_KEY_ID,
                secretAccessKey: config_1.AWS_SECRET_ACCESS_KEY
            }
        });
    }
    async uploadAsset({ storageApproach = enums_1.StorageApproachEnum.MEMORY, Bucket = config_1.AWS_BUCKET_NAME, path = "general", file, ACL = client_s3_1.ObjectCannedACL.private, ContentType }) {
        const command = new client_s3_1.PutObjectCommand({
            Bucket,
            Key: `${config_1.APPLICATION_NAME}/${path}/${(0, node_crypto_1.randomUUID)()}__${file.originalname}`,
            ACL,
            Body: storageApproach === enums_1.StorageApproachEnum.MEMORY ? file.buffer : (0, node_fs_1.createReadStream)(file.path),
            ContentType: file.mimetype || ContentType
        });
        if (!command.input?.Key) {
            throw new exceptions_1.BadRequestException("Fail to upload this asset");
        }
        await this.clinet.send(command);
        return command.input?.Key;
    }
    async uploadLargeAsset({ storageApproach = enums_1.StorageApproachEnum.DISK, Bucket = config_1.AWS_BUCKET_NAME, path = "general", file, ACL = client_s3_1.ObjectCannedACL.private, ContentType, partSize = 5 }) {
        const uploadFile = new lib_storage_1.Upload({
            client: this.clinet,
            params: {
                Bucket,
                Key: `${config_1.APPLICATION_NAME}/${path}/${(0, node_crypto_1.randomUUID)()}__${file.originalname}`,
                ACL,
                Body: storageApproach === enums_1.StorageApproachEnum.MEMORY ? file.buffer : (0, node_fs_1.createReadStream)(file.path),
                ContentType: file.mimetype || ContentType
            },
            partSize: partSize * 1204 * 1024
        });
        uploadFile.on("httpUploadProgress", (process) => {
            console.log(process);
            console.log(`File Upload is ${(process.loaded / process.total) * 100} %`);
        });
        return await uploadFile.done();
    }
    async uploadAssets({ uploadApproach = enums_1.UploadApproachEnum.SMALL, storageApproach = enums_1.StorageApproachEnum.MEMORY, Bucket = config_1.AWS_BUCKET_NAME, path = "general", files, ACL = client_s3_1.ObjectCannedACL.private, ContentType }) {
        let urls = [];
        if (uploadApproach === enums_1.UploadApproachEnum.LARGE) {
            const data = await Promise.all(files.map((file) => {
                return this.uploadLargeAsset({
                    storageApproach,
                    file,
                    ACL,
                    Bucket,
                    ContentType,
                    path
                });
            }));
            urls = data.map(ele => ele.Key);
        }
        else {
            await Promise.all(files.map((file) => {
                return this.uploadAsset({
                    storageApproach,
                    file,
                    ACL,
                    Bucket,
                    ContentType,
                    path
                });
            }));
        }
        return urls;
    }
    async createPreSignedUploadLink({ Bucket = config_1.AWS_BUCKET_NAME, path = "general", expiresIn = config_1.AWS_EXPIRES_IN, ContentType, Originalname }) {
        const command = new client_s3_1.PutObjectCommand({
            Bucket,
            Key: `${config_1.APPLICATION_NAME}/${path}/${(0, node_crypto_1.randomUUID)()}__${Originalname}`,
            ContentType
        });
        if (!command.input?.Key) {
            throw new exceptions_1.BadRequestException("Fail to upload this asset");
        }
        const url = await (0, s3_request_presigner_1.getSignedUrl)(this.clinet, command, { expiresIn });
        return { url, key: command.input.Key };
    }
    async createPreSignedFetchLink({ Bucket = config_1.AWS_BUCKET_NAME, Key, expiresIn = config_1.AWS_EXPIRES_IN, fileName, download }) {
        const command = new client_s3_1.GetObjectCommand({
            Bucket,
            Key,
            ResponseContentDisposition: download === "true" ? `attachment; filename="${fileName || Key.split("/").pop()}"` : undefined,
        });
        const url = await (0, s3_request_presigner_1.getSignedUrl)(this.clinet, command, { expiresIn });
        return url;
    }
    async getAsset({ Bucket = config_1.AWS_BUCKET_NAME, Key }) {
        const command = new client_s3_1.GetObjectCommand({
            Bucket,
            Key,
        });
        return await this.clinet.send(command);
    }
    async deleteAsset({ Bucket = config_1.AWS_BUCKET_NAME, Key }) {
        const command = new client_s3_1.DeleteObjectCommand({
            Bucket,
            Key,
        });
        return await this.clinet.send(command);
    }
    async deleteAssets({ Bucket = config_1.AWS_BUCKET_NAME, Keys }) {
        const command = new client_s3_1.DeleteObjectsCommand({
            Bucket,
            Delete: {
                Objects: Keys,
                Quiet: false
            }
        });
        return await this.clinet.send(command);
    }
    async listFolderDir({ Bucket = config_1.AWS_BUCKET_NAME, Prefix }) {
        const command = new client_s3_1.ListObjectsV2Command({
            Bucket,
            Prefix: `${config_1.APPLICATION_NAME}/${Prefix}`,
        });
        return await this.clinet.send(command);
    }
    async deleteFolderByPrefix({ Bucket = config_1.AWS_BUCKET_NAME, Prefix }) {
        const resault = await this.listFolderDir({ Bucket, Prefix });
        const Keys = resault.Contents?.map(ele => { return { Key: ele.Key }; });
        return await this.deleteAssets({ Bucket, Keys });
    }
}
exports.S3Service = S3Service;
exports.s3Service = new S3Service();
