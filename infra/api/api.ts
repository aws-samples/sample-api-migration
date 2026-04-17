import { EndpointType, MockIntegration, RestApi, RequestValidator, LogGroupLogDestination, MethodLoggingLevel, AccessLogFormat } from "aws-cdk-lib/aws-apigateway";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import { Construct } from "constructs";
import { NagSuppressions } from "cdk-nag";

export interface ApiProps {
  originPath: string;
}
export class Api extends Construct {
  public readonly url: string;
  public readonly originPath: string;

  constructor(scope: Construct, id: string, props: ApiProps) {
    super(scope, id);

    const logGroup = new LogGroup(this, "ApiLogGroup");

    const api = new RestApi(this, "api", {
      restApiName: `api-${props.originPath}`,
      description: `${props.originPath}`,
      endpointConfiguration: {
        types: [EndpointType.REGIONAL],
      },
      deployOptions: {
        accessLogDestination: new LogGroupLogDestination(logGroup),
        accessLogFormat: AccessLogFormat.jsonWithStandardFields(),
        loggingLevel: MethodLoggingLevel.INFO,
        dataTraceEnabled: true,
        metricsEnabled: true,
      },
    });

    const validator = new RequestValidator(this, "RequestValidator", {
      restApi: api,
      validateRequestBody: false,
      validateRequestParameters: false,
    });

    api.root.addMethod("GET",
      new MockIntegration({
        integrationResponses: [
          {
            statusCode: "200",
            responseTemplates: {
              "application/json": `{"message": "Hello from API ${props.originPath}!"}`,
            },
          },
        ],
        requestTemplates: {
          "application/json": '{"statusCode": 200}',
        },
      }),
      {
        methodResponses: [{ statusCode: "200" }],
        requestValidator: validator,
      },
    );

    // Suppress authorization warnings for demo APIs
    NagSuppressions.addResourceSuppressions(api, [
      { id: 'AwsSolutions-APIG4', reason: 'Demo API - authorization not required' },
      { id: 'AwsSolutions-COG4', reason: 'Demo API - Cognito not required' },
    ], true);

    // Suppress WAF and request validation warnings for demo
    NagSuppressions.addResourceSuppressions(api, [
      { id: 'AwsSolutions-APIG3', reason: 'Demo API - WAF not required' },
      { id: 'AwsSolutions-APIG2', reason: 'Demo API - request validation not required' },
    ], true);

    this.url = api.url
    this.originPath = props.originPath
  }
}

