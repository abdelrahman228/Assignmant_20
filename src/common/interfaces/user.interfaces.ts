import { Types } from "mongoose";
import { GenderEnum, ProviderEnum, RoleEnum } from "../enums";

export interface IUser {

    firstName: string;
    lastName: string;
    username?: string;
    email: string;
    password: string;
    friends?: Types.ObjectId[]|IUser[];
    
    phone?: string;
    profilePictures?: string;
    profileCoverPictures?: string[];

    gender?: GenderEnum;
    role: RoleEnum;
    provider?: ProviderEnum;

    changeCrdentialsTime?: Date;
    DOB?: Date;
    confirmEmail?: Date;

    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date;
    restoredAt?: Date;

    extra:{
        name:string
    }

}