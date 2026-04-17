import { Construct } from 'constructs';
import { Role, ServicePrincipal, ManagedPolicy } from 'aws-cdk-lib/aws-iam';
import { CfnAccount } from 'aws-cdk-lib/aws-apigateway';
import { NagSuppressions } from 'cdk-nag';

export class ApiGatewayAccountConfig extends Construct {
  public readonly account: CfnAccount;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    const role = new Role(this, 'CloudWatchRole', {
      assumedBy: new ServicePrincipal('apigateway.amazonaws.com'),
      managedPolicies: [
        ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonAPIGatewayPushToCloudWatchLogs')
      ]
    });

    // Suppress CDK NAG warning for using AWS managed policy (recommended for API Gateway logging)
    NagSuppressions.addResourceSuppressions(role, [
      { id: 'AwsSolutions-IAM4', reason: 'AWS managed policy is recommended for API Gateway CloudWatch logging' }
    ]);

    this.account = new CfnAccount(this, 'Account', {
      cloudWatchRoleArn: role.roleArn
    });
  }
}
