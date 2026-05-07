import { RoleEnum } from "../../common/enums";

export const endpoint = {
    profile: [RoleEnum.USER, RoleEnum.ADMIN],
    softDelete: [RoleEnum.USER, RoleEnum.ADMIN],
    hardDelete: [RoleEnum.ADMIN],
}
