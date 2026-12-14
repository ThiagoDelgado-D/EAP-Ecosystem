import { Module } from "@nestjs/common";
import { UserModule } from "./user.module.js";
import { SignInController } from "./sign-in.controller.js";

@Module({
  imports: [UserModule],
  controllers: [SignInController],
})
export class SignInModule {}

export const signInModules = (isDesktop: boolean): (typeof SignInModule)[] =>
  isDesktop ? [] : [SignInModule];
