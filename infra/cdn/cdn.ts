import { CfnOutput, RemovalPolicy } from "aws-cdk-lib";
import { Construct } from "constructs";
import { Function, FunctionEventType, Distribution, FunctionCode, FunctionRuntime, KeyValueStore, PriceClass, ViewerProtocolPolicy, SecurityPolicyProtocol, AllowedMethods } from "aws-cdk-lib/aws-cloudfront";
import { S3BucketOrigin } from "aws-cdk-lib/aws-cloudfront-origins";
import { Bucket, BucketEncryption } from "aws-cdk-lib/aws-s3";
import { NagSuppressions } from "cdk-nag";
import path from "path";

export interface CdnProps {
  account: string;
}

export class Cdn extends Construct {
  public readonly kvStoreArn: string;
  public readonly domainName: string;

  constructor(scope: Construct, id: string, props: CdnProps) {
    super(scope, id);
    
    const kvStore = new KeyValueStore(this, "KVStore", {
      keyValueStoreName: `api-routing-kvs-${props.account}`
    });

    const bucket = new Bucket(this, "DistributionBucket", {
      enforceSSL: true,
      encryption: BucketEncryption.S3_MANAGED,
      serverAccessLogsPrefix: 'access-logs/',
    });

    const rewriteFunction = new Function(this, "RedirectFunction", {
      functionName: `origin-routing-fct-${props.account}`,
      code: FunctionCode.fromFile({
        filePath: path.join(__dirname, './functions/origin-routing-fct.js')
      }),
      runtime: FunctionRuntime.JS_2_0,
      keyValueStore: kvStore,
    });

    const distribution = new Distribution(this, "CloudFrontDistribution", {
      enableLogging: true,
      priceClass: PriceClass.PRICE_CLASS_100,
      minimumProtocolVersion: SecurityPolicyProtocol.TLS_V1_2_2021,
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_ALL,
        functionAssociations: [
          {
            function: rewriteFunction,
            eventType: FunctionEventType.VIEWER_REQUEST,
          },
        ],
      },
    });

    // Suppress geo restrictions and WAF warnings for demo
    NagSuppressions.addResourceSuppressions(distribution, [
      { id: 'AwsSolutions-CFR1', reason: 'Demo - geo restrictions not required' },
      { id: 'AwsSolutions-CFR2', reason: 'Demo - WAF not required' },
      { id: 'AwsSolutions-CFR4', reason: 'TLS 1.2 minimum already configured' },
      { id: 'AwsSolutions-CFR7', reason: 'Origin Access Control is configured via S3BucketOrigin.withOriginAccessControl()' },
    ]);

    // Suppress S3 access logs warning for CloudFront logging bucket
    NagSuppressions.addResourceSuppressions(distribution, [
      { id: 'AwsSolutions-S1', reason: 'CloudFront logging bucket - access logs not required' },
      { id: 'AwsSolutions-S10', reason: 'CloudFront logging bucket managed by CDK' },
    ], true);

    this.kvStoreArn = kvStore.keyValueStoreArn
    this.domainName = distribution.domainName
  }
}
