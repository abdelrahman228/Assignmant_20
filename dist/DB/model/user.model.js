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
exports.UserModel = void 0;
const mongoose_1 = require("mongoose");
const enums_1 = require("../../common/enums");
const security_1 = require("../../common/utils/security");
const userSchema = new mongoose_1.Schema({
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: {
        type: String, required: function () {
            return this.provider == enums_1.ProviderEnum.SYSTEM;
        }
    },
    phone: { type: String },
    profilePictures: { type: String },
    profileCoverPictures: { type: [String] },
    friends: [{ type: mongoose_1.Types.ObjectId, ref: "User" }],
    gender: { type: Number, enum: enums_1.GenderEnum, default: enums_1.GenderEnum.MALE },
    role: { type: Number, enum: enums_1.RoleEnum, default: enums_1.RoleEnum.USER },
    provider: { type: Number, enum: enums_1.ProviderEnum, default: enums_1.ProviderEnum.SYSTEM },
    changeCrdentialsTime: { type: Date },
    DOB: { type: Date },
    confirmEmail: { type: Date },
    deletedAt: { type: Date },
    restoredAt: { type: Date },
    extra: {
        name: String
    }
}, {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
    strict: true,
    collection: "SOCIAL_MEDIA_USERS"
});
userSchema.virtual('username').set(function (value) {
    const [firstName, lastName] = value.split(" ") || [];
    this.firstName = firstName;
    this.lastName = lastName;
}).get(function () {
    return `${this.firstName} ${this.lastName}`;
});
userSchema.pre(["findOne", "find"], function () {
    console.log(this);
    console.log(this.getQuery());
    const query = this.getQuery();
    if (query.paranoid === false) {
        const { paranoid, ...rest } = query;
        this.setQuery({ ...rest });
    }
    else {
        this.setQuery({ ...query, deletedAt: { $exists: false } });
    }
    console.log(this.getQuery());
});
userSchema.pre(["updateOne", "findOneAndUpdate"], function () {
    const update = this.getUpdate();
    if (update.deletedAt) {
        this.setUpdate({ ...update, $unset: { restoredAt: 1 } });
    }
    if (update.restoredAt) {
        this.setUpdate({ ...update, $unset: { deletedAt: 1 } });
        this.setQuery({ ...this.getQuery(), deletedAt: { $exists: true } });
    }
    const query = this.getQuery();
    if (query.paranoid === false) {
        const { paranoid, ...rest } = query;
        this.setQuery({ ...rest });
    }
    else {
        this.setQuery({ deletedAt: { $exists: false }, ...query });
    }
    console.log(this.getQuery());
});
userSchema.pre(["deleteOne", "findOneAndDelete"], function () {
    const query = this.getQuery();
    if (query.force === true) {
        const { force, ...rest } = query;
        this.setQuery({ ...rest });
    }
    else {
        this.setQuery({ deletedAt: { $exists: true }, ...query });
    }
    console.log(this.getQuery());
});
userSchema.pre("save", async function () {
    this.wasNew = this.isNew;
    if (this.isModified("password")) {
        this.password = await (0, security_1.generateHash)({ plainText: this.password });
    }
    if (this.phone && this.isModified("phone")) {
        this.phone = await (0, security_1.generateEncryption)(this.phone);
    }
});
userSchema.post(["findOneAndDelete", "deleteOne"], async function (doc) {
    if (!doc)
        return;
    const { PostModel } = await Promise.resolve().then(() => __importStar(require("./post.model")));
    const { CommentModel } = await Promise.resolve().then(() => __importStar(require("./comment.model")));
    const userId = doc._id;
    await PostModel.deleteMany({ createdBy: userId });
    await CommentModel.deleteMany({ createdBy: userId });
});
exports.UserModel = mongoose_1.models.User || (0, mongoose_1.model)('User', userSchema);
