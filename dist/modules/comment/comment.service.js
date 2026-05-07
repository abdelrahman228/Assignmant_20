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
exports.commentService = exports.CommentService = void 0;
const mongoose_1 = require("mongoose");
const repository_1 = require("../../DB/repository");
const services_1 = require("../../common/services");
const exceptions_1 = require("../../common/exceptions");
const post_1 = require("../../common/utils/post");
class CommentService {
    userRepository;
    postRepository;
    commentRepository;
    notification;
    redis;
    s3;
    constructor() {
        this.userRepository = new repository_1.UserRepository();
        this.postRepository = new repository_1.PostRepository();
        this.commentRepository = new repository_1.CommentRepository();
        this.notification = services_1.notificationService;
        this.redis = services_1.redisService;
        this.s3 = services_1.s3Service;
    }
    async createComment({ postId }, { content, files = [], tags }, user) {
        const post = await this.postRepository.findOne({
            filter: {
                _id: postId,
                $or: (0, post_1.getAvailability)(user)
            }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Fail to find matching post");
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
                mentions.push(mongoose_1.Types.ObjectId.createFromHexString(tag));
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
        const comment = await this.commentRepository.createOne({
            data: {
                createdBy: user._id,
                content: content,
                attachments,
                postId: post._id,
                tags: mentions
            }
        });
        if (!comment) {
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
                        message: `${user.username} mentioned you in his comment`,
                        postId: post._id,
                        commentId: comment._id
                    })
                }
            });
        }
        return comment.toJSON();
    }
    async replyOnComment({ postId, commentId }, { content, files = [], tags }, user) {
        const comment = await this.commentRepository.findOne({
            filter: {
                _id: commentId,
                postId: postId,
            },
            options: {
                populate: [{
                        path: "postId",
                        match: {
                            $or: (0, post_1.getAvailability)(user)
                        }
                    }]
            }
        });
        if (!comment?.postId) {
            throw new exceptions_1.NotFoundException("Fail to find matching comment");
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
                mentions.push(mongoose_1.Types.ObjectId.createFromHexString(tag));
                (await this.redis.getFCMs(tag) || []).map(token => FCM_Tokens.push(token));
            }
        }
        const post = comment.postId;
        const folderId = post.folderId;
        let attachments = [];
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files,
                path: `post/${folderId}`
            });
        }
        const reply = await this.commentRepository.createOne({
            data: {
                createdBy: user._id,
                content: content,
                attachments,
                postId: post._id,
                commentId: comment._id,
                tags: mentions
            }
        });
        if (!reply) {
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
                        message: `${user.username} mentioned you in his comment`,
                        postId: post._id,
                        commentId: comment._id,
                        reply: reply._id
                    })
                }
            });
        }
        return reply.toJSON();
    }
    async updateComment({ commentId }, { content }, user) {
        const comment = await this.commentRepository.findOneAndUpdate({
            filter: { _id: commentId, createdBy: user._id },
            update: { content, updatedBy: user._id },
            options: { new: true }
        });
        if (!comment) {
            throw new exceptions_1.NotFoundException("Comment not found");
        }
        return comment.toJSON();
    }
    async softDeleteComment({ commentId }, user) {
        const comment = await this.commentRepository.findOneAndUpdate({
            filter: { _id: commentId, createdBy: user._id },
            update: { deletedAt: new Date() },
            options: { new: true }
        });
        if (!comment) {
            throw new exceptions_1.NotFoundException("Comment not found");
        }
    }
    async hardDeleteComment({ commentId }, user) {
        const comment = await this.commentRepository.findOne({
            filter: {
                _id: commentId,
                createdBy: user._id,
                deletedAt: { $exists: true },
                paranoid: false
            }
        });
        if (!comment) {
            throw new exceptions_1.NotFoundException("Comment not found or not soft-deleted");
        }
        const { CommentModel } = await Promise.resolve().then(() => __importStar(require("../../DB/model/comment.model")));
        await CommentModel.deleteMany({ commentId: comment._id });
        if (comment.attachments?.length) {
            await this.s3.deleteAssets({
                Keys: comment.attachments.map(key => ({ Key: key }))
            });
        }
        await this.commentRepository.findOneAndDelete({
            filter: { _id: comment._id, force: true }
        });
    }
    async reactComment({ commentId }, { react }, user) {
        if (react === undefined) {
            const comment = await this.commentRepository.findOne({ filter: { _id: commentId } });
            if (!comment) {
                throw new exceptions_1.NotFoundException("Comment not found");
            }
            return comment.toJSON();
        }
        const comment = await this.commentRepository.findOneAndUpdate({
            filter: { _id: commentId },
            update: { $pull: { likes: { createdBy: user._id } } },
            options: { new: false }
        });
        if (!comment) {
            throw new exceptions_1.NotFoundException("Comment not found");
        }
        if (Number(react) === 0)
            return comment.toJSON();
        const updated = await this.commentRepository.findOneAndUpdate({
            filter: { _id: commentId },
            update: { $push: { likes: { react: Number(react), createdBy: user._id } } },
            options: { new: true }
        });
        return updated.toJSON();
    }
}
exports.CommentService = CommentService;
exports.commentService = new CommentService();
