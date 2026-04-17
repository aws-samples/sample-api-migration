import { Construct } from 'constructs';
import { CfnOutput, Stack, StackProps } from 'aws-cdk-lib';
import { Api } from './api/api';
import { ApiGatewayAccountConfig } from './api/account-config';
import { Cdn } from './cdn/cdn';

export class DemoStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // Configure API Gateway account settings for CloudWatch Logs
    const accountConfig = new ApiGatewayAccountConfig(this, 'ApiGatewayAccount');

    // Create APIs
    let apiA = new Api(this, 'apiA', { originPath: 'A'})
    let apiB1 = new Api(this, 'apiB1', { originPath: 'B1'})
    let apiB2 = new Api(this, 'apiB2', { originPath: 'B2'})

    // Ensure APIs depend on account configuration
    apiA.node.addDependency(accountConfig.account);
    apiB1.node.addDependency(accountConfig.account);
    apiB2.node.addDependency(accountConfig.account);

    // Create CDN
    let cdn = new Cdn(this, 'cdn', {
      account: this.account
    })

    // Outputs
    new CfnOutput(this, `APIGATEWAY${apiA.originPath}URL`, { value: apiA.url });
    new CfnOutput(this, `APIGATEWAY${apiB1.originPath}URL`, { value: apiB1.url });
    new CfnOutput(this, `APIGATEWAY${apiB2.originPath}URL`, { value: apiB2.url });
    new CfnOutput(this, "CLOUDFRONTDOMAINNAME", { value: cdn.domainName});
    new CfnOutput(this, "KVSTOREARN", { value: cdn.kvStoreArn });
  }
}
