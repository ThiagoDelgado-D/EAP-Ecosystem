import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { databaseOptions } from "./database-options.js";
import { openDatabase } from "./open-database.js";

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: databaseOptions,
      inject: [ConfigService],
      dataSourceFactory: openDatabase,
    }),
  ],
})
export class DatabaseModule {}
