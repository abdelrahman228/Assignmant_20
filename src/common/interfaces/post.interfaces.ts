import { Types } from "mongoose";
import { IUser } from "./user.interfaces";
import { AvailabilityEnum } from "../enums";
/**** */
export interface IReact {
    react: number;
    createdBy: Types.ObjectId | IUser;
}
/**** */
export interface IPost {
    folderId: string;
    content?: string;
    attachments?: string[];

    likes?: IReact[];
    tags?: Types.ObjectId[] | IUser[];
    availability: AvailabilityEnum;

    createdBy: Types.ObjectId | IUser;
    updatedBy?: Types.ObjectId | IUser;

    createdAt: Date;
    deletedAt?: Date;
    restoredAt?: Date;
    updatedAt?: Date;
}