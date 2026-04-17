#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { DemoStack } from '../infra/demo-stack';
import { Aspects } from 'aws-cdk-lib';
import { AwsSolutionsChecks } from 'cdk-nag';

const app = new cdk.App();
Aspects.of(app).add(new AwsSolutionsChecks());
new DemoStack(app, 'DemoStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION
}});