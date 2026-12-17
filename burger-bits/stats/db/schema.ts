import {sqliteTable,integer,text,index} from 'drizzle-orm/sqlite-core';
export const recipes=sqliteTable('recipes',{code:integer('code').primaryKey(),hits:integer('hits').notNull(),created:integer('created').notNull()},t=>[index('most_picked').on(t.hits,t.code)]);
export const totals=sqliteTable('totals',{day:integer('day').primaryKey(),uniques:integer('uniques').notNull(),claims:integer('claims').notNull()});
export const limits=sqliteTable('limits',{key:text('key').primaryKey(),hits:integer('hits').notNull(),until:integer('until').notNull(),level:integer('level').notNull(),expiry:integer('expiry').notNull()},t=>[index('expiry').on(t.expiry)]);
export const tokens=sqliteTable('tokens',{key:text('key').primaryKey(),expiry:integer('expiry').notNull()},t=>[index('tokenexpiry').on(t.expiry)]);
export const coverage=sqliteTable('coverage',{slot:integer('slot').primaryKey(),amount:integer('amount').notNull()});
export const countries=sqliteTable('countries',{country:text('country').primaryKey(),amount:integer('amount').notNull()});
