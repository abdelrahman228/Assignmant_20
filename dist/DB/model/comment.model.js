"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommentModel = void 0;
const mongoose_1 = require("mongoose");
const mongoose_2 = require("mongoose");
const commentSchema = new mongoose_1.Schema({
    content: {
        type: String,
        required: function () {
            return !this.attachments?.length;
        }
    },
    attachments: { type: [String] },
    likes: [{
            react: { type: Number, required: true },
            createdBy: { type: mongoose_2.Types.ObjectId, ref: "User", required: true }
        }],
    tags: [{ type: mongoose_2.Types.ObjectId, ref: "User" }],
    postId: { type: mongoose_2.Types.ObjectId, ref: "Post", required: true },
    commentId: { type: mongoose_2.Types.ObjectId, ref: "Comment" },
    updatedBy: { type: mongoose_2.Types.ObjectId, ref: "User" },
    createdBy: { type: mongoose_2.Types.ObjectId, ref: "User", required: true },
    deletedAt: { type: Date },
    restoredAt: { type: Date },
}, {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
    strict: true,
    collection: "SOCIAL_APP_commentS"
});
commentSchema.virtual("reply", {
    localField: "_id",
    foreignField: "commentId",
    ref: "Comment",
    justOne: true,
});
commentSchema.pre(["findOne", "find", "countDocuments"], function () {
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
commentSchema.pre(["updateOne", "findOneAndUpdate"], function () {
    const update = this.getUpdate();
    const directUpdate = update.$set ?? update;
    if (directUpdate.deletedAt) {
        this.setUpdate({ ...update, $unset: { restoredAt: 1 } });
    }
    if (directUpdate.restoredAt) {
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
});
commentSchema.pre(["deleteOne", "findOneAndDelete"], function () {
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
exports.CommentModel = mongoose_1.models.Comment || (0, mongoose_1.model)('Comment', commentSchema);
exports.CommentModel.createIndexes();
