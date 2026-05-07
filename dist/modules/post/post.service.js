"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.postService = exports.PostService = void 0;
const mongoose_1 = require("mongoose");
const repository_1 = require("../../DB/repository");
const services_1 = require("../../common/services");
const exceptions_1 = require("../../common/exceptions");
const node_crypto_1 = require("node:crypto");
const post_1 = require("../../common/utils/post");
const enums_1 = require("../../common/enums");
const objectId_1 = require("../../common/utils/objectId");
class PostService {
    userRepository;
    postRepository;
    notification;
    redis;
    s3;
    constructor() {
        this.userRepository = new repository_1.UserRepository();
        this.postRepository = new repository_1.PostRepository();
        this.notification = services_1.notificationService;
        this.redis = services_1.redisService;
        this.s3 = services_1.s3Service;
    }
    async postList({ page, size, search }, user) {
        const posts = await this.postRepository.paginate({
            filter: {
                $or: (0, post_1.getAvailability)(user),
                ...(search?.length ? { content: { $regex: search, $options: "i" } } : {})
            },
            page, size,
            options: {
                populate: [{ path: "comments", populate: [{ path: "reply", populate: [{ path: "reply" }] }] }]
            }
        });
        return posts;
    }
    async createPost({ availability, content, files = [], tags }, user) {
        const mentions = [];
        const FCM_Tokens = [];
        if (tags?.length) {
            const mentionedAccounts = await this.userRepository.find({
                filter: {
                    _id: { $in: tags }
                }
            });
            if (mentionedAccounts.length != tags.length) {
                throw new exceptions_1.NotFoundException("Fail to find some or all mentioned accounts");
            }
            for (const tag of tags) {
                mentions.push(mongoose_1.Types.ObjectId.createFromHexString(tag));
                (await this.redis.getFCMs(tag) || []).map(token => FCM_Tokens.push(token));
            }
        }
        const folderId = (0, node_crypto_1.randomUUID)();
        let attachments = [];
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files,
                path: `post/${folderId}`
            });
        }
        const post = await this.postRepository.createOne({
            data: {
                createdBy: user._id,
                content: content,
                attachments,
                folderId,
                availability,
                tags: mentions
            }
        });
        if (!post) {
            if (attachments.length) {
                await this.s3.deleteAssets({
                    Keys: attachments.map(ele => { return { Key: ele }; }),
                });
            }
            throw new exceptions_1.BadRequestException("Fail");
        }
        if (FCM_Tokens.length) {
            await this.notification.sendNotifications({
                tokens: FCM_Tokens, data: {
                    title: "Post Mention",
                    body: JSON.stringify({
                        message: `${user.username} mentioned you in his post`,
                        postId: post._id,
                    })
                }
            });
        }
        return post.toJSON();
    }
    async updatePost({ postId }, { availability, content, files = [], tags = [], removeFiles = [], removeTags = [] }, user) {
        const post = await this.postRepository.findOne({
            filter: { _id: postId, createdBy: user._id }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Fail to find matching post");
        }
        if (!post.content && !content && !files?.length && post.attachments?.length == removeFiles.length) {
            throw new exceptions_1.BadRequestException("We cannot leave empty post");
        }
        const mentions = [];
        const FCM_Tokens = [];
        if (tags?.length) {
            const mentionedAccounts = await this.userRepository.find({
                filter: {
                    _id: { $in: tags }
                }
            });
            if (mentionedAccounts.length != tags.length) {
                throw new exceptions_1.NotFoundException("Fail to find some or all mentioned accounts");
            }
            for (const tag of tags) {
                mentions.push((0, objectId_1.toObjectId)(tag));
                (await this.redis.getFCMs(tag) || []).map(token => FCM_Tokens.push(token));
            }
        }
        const folderId = post.folderId;
        let attachments = [];
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files,
                path: `post/${folderId}`
            });
        }
        const updatePost = await this.postRepository.findOneAndUpdate({
            filter: {
                _id: postId,
                createdBy: user._id
            },
            update: [
                {
                    $set: {
                        content: content || post.content,
                        availability: Number(availability || post.availability),
                        updatedBy: user._id,
                        attachments: {
                            $setUnion: [
                                {
                                    $setDifference: [
                                        "$attachments",
                                        removeFiles
                                    ]
                                },
                                attachments
                            ]
                        },
                        tags: {
                            $setUnion: [
                                {
                                    $setDifference: [
                                        "$tags",
                                        removeTags.map(ele => { return (0, objectId_1.toObjectId)(ele); })
                                    ]
                                },
                                mentions
                            ]
                        },
                    }
                }
            ]
        });
        if (!updatePost) {
            if (attachments.length) {
                await this.s3.deleteAssets({
                    Keys: attachments.map(ele => { return { Key: ele }; }),
                });
            }
            throw new exceptions_1.BadRequestException("Fail");
        }
        if (removeFiles.length) {
            await this.s3.deleteAssets({
                Keys: removeFiles.map(ele => { return { Key: ele }; }),
            });
        }
        if (FCM_Tokens.length) {
            await this.notification.sendNotifications({
                tokens: FCM_Tokens, data: {
                    title: "Post Mention",
                    body: JSON.stringify({
                        message: `${user.username} mentioned you in his post`,
                        postId: post._id,
                    })
                }
            });
        }
        return updatePost.toJSON();
    }
    async reactPost({ postId }, { react }, user) {
        if (react === undefined) {
            const post = await this.postRepository.findOne({
                filter: { _id: postId, $or: (0, post_1.getAvailability)(user) }
            });
            if (!post) {
                throw new exceptions_1.NotFoundException("Fail to find matching post");
            }
            return post.toJSON();
        }
        const post = await this.postRepository.findOneAndUpdate({
            filter: { _id: postId, $or: (0, post_1.getAvailability)(user) },
            update: { $pull: { likes: { createdBy: user._id } } },
            options: { new: false }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Fail to find matching post");
        }
        if (Number(react) === enums_1.ReactEnum.UNLIKE) {
            return post.toJSON();
        }
        const updated = await this.postRepository.findOneAndUpdate({
            filter: { _id: postId, deletedAt: { $exists: false } },
            update: { $push: { likes: { react: Number(react), createdBy: user._id } } },
            options: { new: true }
        });
        return updated.toJSON();
    }
    async getPost({ postId }, user) {
        const post = await this.postRepository.findOne({
            filter: {
                _id: postId,
                $or: (0, post_1.getAvailability)(user)
            },
            options: {
                populate: [{ path: "comments", populate: [{ path: "reply", populate: [{ path: "reply" }] }] }]
            }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Post not found");
        }
        return post.toJSON();
    }
    async softDeletePost({ postId }, user) {
        const post = await this.postRepository.findOneAndUpdate({
            filter: { _id: postId, createdBy: user._id },
            update: { deletedAt: new Date() },
            options: { new: true }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Post not found");
        }
    }
    async restorePost({ postId }, user) {
        const post = await this.postRepository.findOneAndUpdate({
            filter: { _id: postId, createdBy: user._id, paranoid: false },
            update: { restoredAt: new Date() },
            options: { new: true }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Post not found or not deleted");
        }
        return post.toJSON();
    }
    async hardDeletePost({ postId }, user) {
        const post = await this.postRepository.findOne({
            filter: { _id: postId, createdBy: user._id, deletedAt: { $exists: true }, paranoid: false }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Post not found or not soft-deleted");
        }
        const { CommentModel } = await Promise.resolve().then(() => __importStar(require("../../DB/model/comment.model")));
        await CommentModel.deleteMany({ postId: post._id });
        if (post.attachments?.length) {
            await this.s3.deleteAssets({
                Keys: post.attachments.map(key => ({ Key: key }))
            });
        }
        await this.postRepository.deleteOne({ filter: { _id: post._id, force: true } });
    }
}
exports.PostService = PostService;
exports.postService = new PostService();
