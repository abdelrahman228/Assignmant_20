import { Types } from "mongoose";
import { IUser } from "./user.interfaces";
import { AvailabilityEnum } from "../enums";

export interface IStoryView {
    viewedBy: Types.ObjectId | IUser;
    viewedAt: Date;
}

export interface IStory {
    content?: string;
    attachments?: string[];
    expiresAt: Date;
    views?: IStoryView[];
    availability: AvailabilityEnum;
    createdBy: Types.ObjectId | IUser;
    deletedAt?: Date;
    createdAt?: Date;
    updatedAt?: Date;
}