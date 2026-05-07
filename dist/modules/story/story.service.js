"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.storyService = exports.StoryService = void 0;
const story_repository_1 = require("../../DB/repository/story.repository");
const services_1 = require("../../common/services");
const exceptions_1 = require("../../common/exceptions");
const node_crypto_1 = require("node:crypto");
const post_1 = require("../../common/utils/post");
const enums_1 = require("../../common/enums");
class StoryService {
    storyRepository;
    s3;
    constructor() {
        this.storyRepository = new story_repository_1.StoryRepository();
        this.s3 = services_1.s3Service;
    }
    async createStory({ content, files = [], availability }, user) {
        if (!content && !files.length) {
            throw new exceptions_1.BadRequestException("Story must have content or attachments");
        }
        const folderId = (0, node_crypto_1.randomUUID)();
        let attachments = [];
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
                availability: availability ?? enums_1.AvailabilityEnum.PUBLIC,
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
            }
        });
        if (!story) {
            if (attachments.length) {
                await this.s3.deleteAssets({ Keys: attachments.map(k => ({ Key: k })) });
            }
            throw new exceptions_1.BadRequestException("Failed to create story");
        }
        return story.toJSON();
    }
    async getStories(user) {
        const friendIds = user.friends ?? [];
        return this.storyRepository.find({
            filter: {
                createdBy: { $in: [...friendIds, user._id] },
                expiresAt: { $gt: new Date() },
                $or: (0, post_1.getAvailability)(user)
            },
            options: {
                populate: [{ path: "createdBy", select: "firstName lastName profilePictures" }],
                sort: { createdAt: -1 }
            }
        });
    }
    async viewStory({ storyId }, user) {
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
            if (!existingStory)
                throw new exceptions_1.NotFoundException("Story not found or expired");
            return existingStory.toJSON();
        }
        return story.toJSON();
    }
    async deleteStory({ storyId }, user) {
        const story = await this.storyRepository.findOne({
            filter: { _id: storyId, createdBy: user._id }
        });
        if (!story)
            throw new exceptions_1.NotFoundException("Story not found");
        if (story.attachments?.length) {
            await this.s3.deleteAssets({
                Keys: story.attachments.map(k => ({ Key: k }))
            });
        }
        await this.storyRepository.findOneAndDelete({
            filter: { _id: storyId, createdBy: user._id, force: true }
        });
    }
    async getStoryViewers({ storyId }, user) {
        const story = await this.storyRepository.findOne({
            filter: { _id: storyId, createdBy: user._id },
            options: {
                populate: [{ path: "views.viewedBy", select: "firstName lastName profilePictures" }]
            }
        });
        if (!story)
            throw new exceptions_1.NotFoundException("Story not found");
        return story.toJSON();
    }
}
exports.StoryService = StoryService;
exports.storyService = new StoryService();
