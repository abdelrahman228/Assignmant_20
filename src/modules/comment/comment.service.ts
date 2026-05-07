import { HydratedDocument, Types } from "mongoose";
import { CreateCommentBodyDto, CreateCommentParamsDto, CreateReplyOnCommentParamsDto, DeleteCommentParamsDto, ReactCommentParamsDto, ReactCommentQueryDto, UpdateCommentBodyDto, UpdateCommentParamsDto } from "./comment.dto";
import { IComment, IPost, IUser } from "../../common/interfaces";
import { CommentRepository, PostRepository, UserRepository } from "../../DB/repository";
import { NotificationService, notificationService, redisService, RedisService, s3Service, S3Service } from "../../common/services";
import { BadRequestException, NotFoundException } from "../../common/exceptions";
import { getAvailability } from "../../common/utils/post";


export class CommentService {
    private readonly userRepository: UserRepository;
    private readonly postRepository: PostRepository;
    private readonly commentRepository: CommentRepository;
    private readonly notification: NotificationService;
    private readonly redis: RedisService
    private readonly s3: S3Service
    constructor() {
        this.userRepository = new UserRepository();
        this.postRepository = new PostRepository();
        this.commentRepository = new CommentRepository();
        this.notification = notificationService;
        this.redis = redisService;
        this.s3 = s3Service;
    }

    async createComment({ postId }: CreateCommentParamsDto, { content, files = [], tags }: CreateCommentBodyDto, user: HydratedDocument<IUser>): Promise<IComment> {

        const post = await this.postRepository.findOne({
            filter: {
                _id: postId,
                $or: getAvailability(user)
            }
        })
        if (!post) {
            throw new NotFoundException("Fail to find matching post")
        }



        const mentions: Types.ObjectId[] = []
        const FCM_Tokens: string[] = []
        if (tags?.length) {
            const mentionedAccounts = await this.userRepository.find({
                filter: {
                    _id: { $in: tags }
                }
            })
            if (mentionedAccounts.length != tags.length) {
                throw new NotFoundException("Fail to find some or all mentioned accounts")
            }
            for (const tag of tags) {
                mentions.push(Types.ObjectId.createFromHexString(tag));
                (await this.redis.getFCMs(tag) || []).map(token => FCM_Tokens.push(token))
            }
        }

        const folderId = post.folderId;
        let attachments: string[] = []
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files as Express.Multer.File[],
                path: `post/${folderId}`
            });
        }
        const comment = await this.commentRepository.createOne({
            data: {
                createdBy: user._id,
                content: content as string,
                attachments,
                postId: post._id,
                tags: mentions
            }
        })

        if (!comment) {
            if (attachments.length) {
                await this.s3.deleteAssets({
                    Keys: attachments.map(ele => { return { Key: ele } }),
                });
            }
            throw new BadRequestException("Fail")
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
            })
        }

        return comment.toJSON();
    }

    async replyOnComment({ postId, commentId }: CreateReplyOnCommentParamsDto, { content, files = [], tags }: CreateCommentBodyDto, user: HydratedDocument<IUser>): Promise<IComment> {

        const comment = await this.commentRepository.findOne({
            filter: {
                _id: commentId,
                postId: postId,
            },
            options: {
                populate: [{
                    path: "postId",
                    match: {
                        $or: getAvailability(user)
                    }
                }]
            }
        })
        if (!comment?.postId) {
            throw new NotFoundException("Fail to find matching comment")
        }



        const mentions: Types.ObjectId[] = []
        const FCM_Tokens: string[] = []
        if (tags?.length) {
            const mentionedAccounts = await this.userRepository.find({
                filter: {
                    _id: { $in: tags }
                }
            })
            if (mentionedAccounts.length != tags.length) {
                throw new NotFoundException("Fail to find some or all mentioned accounts")
            }
            for (const tag of tags) {
                mentions.push(Types.ObjectId.createFromHexString(tag));
                (await this.redis.getFCMs(tag) || []).map(token => FCM_Tokens.push(token))
            }
        }

        const post = comment.postId as HydratedDocument<IPost>
        const folderId = post.folderId;
        let attachments: string[] = []
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files as Express.Multer.File[],
                path: `post/${folderId}`
            });
        }
        const reply = await this.commentRepository.createOne({
            data: {
                createdBy: user._id,
                content: content as string,
                attachments,
                postId: post._id,
                commentId: comment._id,
                tags: mentions
            }
        })

        if (!reply) {
            if (attachments.length) {
                await this.s3.deleteAssets({
                    Keys: attachments.map(ele => { return { Key: ele } }),
                });
            }
            throw new BadRequestException("Fail")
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
            })
        }

        return reply.toJSON();
    }
    /*** */
    async updateComment(
        { commentId }: UpdateCommentParamsDto,
        { content }: UpdateCommentBodyDto,
        user: HydratedDocument<IUser>
    ): Promise<IComment> {
        const comment = await this.commentRepository.findOneAndUpdate({
            filter: { _id: commentId, createdBy: user._id },
            update: { content, updatedBy: user._id },
            options: { new: true }
        });
        if (!comment) {
            throw new NotFoundException("Comment not found");
        }
        return comment.toJSON();
    }

    async softDeleteComment(
        { commentId }: DeleteCommentParamsDto,
        user: HydratedDocument<IUser>
    ): Promise<void> {
        const comment = await this.commentRepository.findOneAndUpdate({
            filter: { _id: commentId, createdBy: user._id },
            update: { deletedAt: new Date() },
            options: { new: true }
        });
        if (!comment) {
            throw new NotFoundException("Comment not found");
        }
    }

    async hardDeleteComment(
        { commentId }: DeleteCommentParamsDto,
        user: HydratedDocument<IUser>
    ): Promise<void> {
        const comment = await this.commentRepository.findOne({
            filter: {
                _id: commentId,
                createdBy: user._id,
                deletedAt: { $exists: true },
                paranoid: false
            }
        });
        if (!comment) {
            throw new NotFoundException("Comment not found or not soft-deleted");
        }

        const { CommentModel } = await import("../../DB/model/comment.model");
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

    async reactComment(
        { commentId }: ReactCommentParamsDto,
        { react }: ReactCommentQueryDto,
        user: HydratedDocument<IUser>
    ): Promise<IComment> {
        if (react === undefined) {
            const comment = await this.commentRepository.findOne({ filter: { _id: commentId } });
            if (!comment) {
                throw new NotFoundException("Comment not found");
            }
            return comment.toJSON();
        }

        const comment = await this.commentRepository.findOneAndUpdate({
            filter: { _id: commentId },
            update: { $pull: { likes: { createdBy: user._id } } },
            options: { new: false }
        });
        if (!comment) {
            throw new NotFoundException("Comment not found");
        }

        if (Number(react) === 0) return comment.toJSON(); // UNLIKE

        const updated = await this.commentRepository.findOneAndUpdate({
            filter: { _id: commentId },
            update: { $push: { likes: { react: Number(react), createdBy: user._id } } },
            options: { new: true }
        });
        return updated!.toJSON();
    }
    /***** */
}

export const commentService = new CommentService()