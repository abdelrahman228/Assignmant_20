import { Types } from "mongoose";
import { IUser } from "./user.interfaces";
import { IPost, IReact } from "./post.interfaces";


export interface IComment {

    content?: string;
    attachments?: string[];

    likes?: IReact[];
    tags?: Types.ObjectId[] | IUser[];

    postId: Types.ObjectId|IPost;
    commentId: Types.ObjectId|IComment;

    createdBy: Types.ObjectId | IUser;
    updatedBy?: Types.ObjectId | IUser;

    createdAt: Date;
    deletedAt?: Date;
    restoredAt?: Date;
    updatedAt?: Date;
}