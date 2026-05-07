import { createClient, RedisClientType } from "redis";
import { REDIS_URI } from "../../config/config";
import { EmailEnum } from "../enums";
import { Types } from "mongoose";

type RedisKeyType = { email: string, subject?: EmailEnum }

export class RedisService {

    private readonly client: RedisClientType;

    constructor() {

        this.client = createClient({ url: REDIS_URI })
        this.handelEvents()
    }

    private handelEvents() {
        this.client.on("error", (error) => { console.log(`REDIS Error ... ${error}`) })
        this.client.on("ready", () => { console.log(`REDIS Is READY,,,❤️`) })

    }

    public async connect() {
        await this.client.connect()
        console.log(`REDIS IS CONNECTED 🌸`);

    }

    /** */
    otpKye = ({ email, subject = EmailEnum.CONFIRM_EMAIL }: RedisKeyType): string => {
        return `OTP::User::${email}::${subject}`
    }

    otpMaxRequestKye = ({ email, subject = EmailEnum.CONFIRM_EMAIL }: RedisKeyType): string => {
        return `${this.otpKye({ email, subject })}::MaxTrial`
    }

    otpBlockKey = ({ email, subject = EmailEnum.CONFIRM_EMAIL }: RedisKeyType): string => {
        return `${this.otpKye({ email, subject })}::Block`
    }

    baseRevokeTokenKey = (userID: Types.ObjectId | string): string => {
        return `RevokeToken::${userID.toString()}`
    }

    revokeTokenKey = ({ userID, jti }: { userID: Types.ObjectId | string, jti: string }): string => {
        return `${this.baseRevokeTokenKey(userID)}::${jti}`
    }



    set = async ({
        key,
        value,
        ttl
    }: {
        key: string
        value: any
        ttl?: number | undefined
    }): Promise<string | null> => {
        try {
            let data = value === 'string' ? value : JSON.stringify(value)
            return ttl ? await this.client.set(key, data, { EX: ttl }) : await this.client.set(key, data)

        } catch (error) {
            console.log(`Fail in redis set operation ${error}`);
            return null
        }
    }

    update = async ({
        key,
        value,
        ttl
    }: {
        key: string
        value: string | object
        ttl?: number | undefined
    }): Promise<string | number | null> => {
        try {
            if (!await this.client.exists(key)) return 0;
            return await this.set({ key, value, ttl })

        } catch (error) {
            console.log(`Fail in redis set operation ${error}`);
            return 0
        }
    }

    get = async (key: string): Promise<any> => {
        try {
            try {
                return JSON.parse(await this.client.get(key) as string)
            } catch (error) {
                return await this.client.get(key)
            }
        } catch (error) {
            console.log(`Fail in redis set operation ${error}`);
            return
        }
    }

    ttl = async (key: string): Promise<number> => {
        try {
            return await this.client.ttl(key)
        } catch (error) {
            console.log(`Fail in redis ttl operation ${error}`);
            return -2
        }
    }

    exists = async (key: string): Promise<number> => {
        try {
            return await this.client.exists(key)
        } catch (error) {
            console.log(`Fail in redis exists operation ${error}`);
            return -2
        }
    }

    incr = async (key: string): Promise<number> => {
        try {

            return this.client.incr(key)

        } catch (error) {
            console.log(`Fail in redis set operation ${error}`);
            return -2
        }
    }

    expire = async ({ key, ttl }: { key: string, ttl: number }): Promise<number> => {
        try {
            return await this.client.expire(key, ttl)
        } catch (error) {
            console.log(`Fail in redis add-expire operation ${error}`);
            return 0
        }
    }

    mGet = async (keys: string[]): Promise<string[] | number | null> => {
        try {
            if (!keys.length) return 0;
            return await this.client.mGet(keys) as string[]
        } catch (error) {
            console.log(`Fail in redis mGet operation ${error}`);
            return []
        }
    }

    keys = async (prefix: string): Promise<string[]> => {
        try {
            return await this.client.keys(`${prefix}*`)
        } catch (error) {
            console.log(`Fail in redis keys operation ${error}`);
            return []
        }
    }

    deletKey = async (key: string | string[]): Promise<number> => {
        try {
            if (!key.length) return 0;
            return await this.client.del(key)
        } catch (error) {
            console.log(`Fail in redis dell operation ${error}`);
            return 0
        }
    }

    FCM_key(userId: Types.ObjectId | string) {
        return `user:FCM:${userId.toString()}`;
    }
    async addFCM(userId: Types.ObjectId | string, FCMToken: string) {
        return await this.client.sAdd(this.FCM_key(userId), FCMToken);
    }

    async removeFCM(userId: Types.ObjectId | string, FCMToken: string) {
        return await this.client.sRem(this.FCM_key(userId), FCMToken);
    }

    async getFCMs(userId: Types.ObjectId | string) {
        return await this.client.sMembers(this.FCM_key(userId));
    }

    async hasFCMs(userId: Types.ObjectId | string) {
        return await this.client.sCard(this.FCM_key(userId));
    }

    async removeFCMUser(userId: Types.ObjectId | string) {
        return await this.client.del(this.FCM_key(userId));
    }



}


export const redisService = new RedisService()