import { HydratedDocument, Types } from "mongoose";
import { IStory, IUser } from "../../common/interfaces";
import { StoryRepository } from "../../DB/repository/story.repository";
import { s3Service, S3Service } from "../../common/services";
import { BadRequestException, NotFoundException } from "../../common/exceptions";
import { randomUUID } from "node:crypto";
import { getAvailability } from "../../common/utils/post";
import { AvailabilityEnum } from "../../common/enums";
import { CreateStoryBodyDto, CreateStoryParamsDto } from "./story.dto";

export class StoryService {
    private readonly storyRepository: StoryRepository;
    private readonly s3: S3Service;

    constructor() {
        this.storyRepository = new StoryRepository();
        this.s3 = s3Service;

    }

    async createStory(
        { content, files = [], availability }: CreateStoryBodyDto & { files?: Express.Multer.File[] },
        user: HydratedDocument<IUser>
    ): Promise<IStory> {
        if (!content && !files.length) {
            throw new BadRequestException("Story must have content or attachments");
        }

        const folderId = randomUUID();
        let attachments: string[] = [];

        if (files.length) {
            attachments = await this.s3.uploadAssets({
                files,
                path: `stories/${user._id.toString()}/${folderId}`
            });
        }

        const story = await this.storyRepository.createOne({
            data: {
                createdBy: user._id,
                content,
                attachments,
                availability: availability ?? AvailabilityEnum.PUBLIC,
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
            }
        });

        if (!story) {
            if (attachments.length) {
                await this.s3.deleteAssets({ Keys: attachments.map(k => ({ Key: k })) });
            }
            throw new BadRequestException("Failed to create story");
        }

        return story.toJSON();
    }

    async getStories(user: HydratedDocument<IUser>): Promise<IStory[]> {
        const friendIds = user.friends as Types.ObjectId[] ?? [];

        return this.storyRepository.find({
            filter: {
                createdBy: { $in: [...friendIds, user._id] },
                expiresAt: { $gt: new Date() },
                $or: getAvailability(user)
            },
            options: {
                populate: [{ path: "createdBy", select: "firstName lastName profilePictures" }],
                sort: { createdAt: -1 }
            }
        });
    }

    async viewStory(
        { storyId }: CreateStoryParamsDto,
        user: HydratedDocument<IUser>
    ): Promise<IStory> {
        const story = await this.storyRepository.findOneAndUpdate({
            filter: {
                _id: storyId,
                expiresAt: { $gt: new Date() },
                "views.viewedBy": { $ne: user._id }
            },
            update: {
                $push: { views: { viewedBy: user._id, viewedAt: new Date() } }
            },
            options: { new: true }
        });

        if (!story) {
            const existingStory = await this.storyRepository.findOne({
                filter: { _id: storyId, expiresAt: { $gt: new Date() } }
            });
            if (!existingStory) throw new NotFoundException("Story not found or expired");
            return existingStory.toJSON();
        }

        return story.toJSON();
    }

    async deleteStory(
        { storyId }: CreateStoryParamsDto,
        user: HydratedDocument<IUser>
    ): Promise<void> {
        const story = await this.storyRepository.findOne({
            filter: { _id: storyId, createdBy: user._id }
        });
        if (!story) throw new NotFoundException("Story not found");

        if (story.attachments?.length) {
            await this.s3.deleteAssets({
                Keys: story.attachments.map(k => ({ Key: k }))
            });
        }

        await this.storyRepository.findOneAndDelete({
            filter: { _id: storyId, createdBy: user._id, force: true }
        });
    }

    async getStoryViewers(
        { storyId }: CreateStoryParamsDto,
        user: HydratedDocument<IUser>
    ): Promise<IStory> {
        const story = await this.storyRepository.findOne({
            filter: { _id: storyId, createdBy: user._id },
            options: {
                populate: [{ path: "views.viewedBy", select: "firstName lastName profilePictures" }]
            }
        });
        if (!story) throw new NotFoundException("Story not found");
        return story.toJSON();
    }
}

export const storyService = new StoryService();