
export interface ILoginResponse{ access_token: string, refresh_token: string }

export interface ISignUpResponse extends ILoginResponse {
    username: string;
    _id: string;
}

