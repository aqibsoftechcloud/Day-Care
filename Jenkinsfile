
pipeline {
    agent any

    tools {
        nodejs 'NodeJS-22'
    }

    parameters {
        booleanParam(
            name: 'DEPLOY_TO_PRODUCTION',
            defaultValue: false,
            description: 'Enable only after successful CI validation and production pre-checks.'
        )
    }

    environment {
        AWS_REGION = 'ap-south-1'
        ARTIFACT_BUCKET = 'daycare-jenkins-artifacts-773475891350'
        PRODUCTION_INSTANCE_ID = 'i-0c1bfcdf425203321'

        S3_BUCKET_NAME = 'daycare-media-773475891350'
        S3_PUBLIC_BASE_URL = 'https://db9xptc6yy4zm.cloudfront.net'

        AWS_SHARED_CREDENTIALS_FILE = '/dev/null'

        // Build-only placeholders. Never use production secrets here.
        DB_HOST = '127.0.0.1'
        DB_PORT = '3306'
        DB_USER = 'build'
        DB_PASSWORD = 'build-only-password'
        DB_NAME = 'build'
        DATABASE_URL = 'mysql://build:build-only-password@127.0.0.1:3306/build'

        JWT_SECRET = 'build-only-placeholder-jwt-secret'
        AI_CONFIG_ENCRYPTION_KEY = 'build-only-placeholder-encryption-key'
        USER_ID_ENCRYPTION_KEY = 'build-only-placeholder-user-key'

        NEXT_PUBLIC_SITE_URL = 'https://15.252.84.75'
        TRUSTED_PROXY_HOPS = '1'
    }

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    stages {

        stage('Checkout') {
            steps {
                // Remove stale packages and old workspace contents.
                deleteDir()

                checkout scm

                sh 'git rev-parse --short HEAD'
            }
        }

        stage('Check Node.js') {
            steps {
                sh 'node --version && npm --version'
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Generate Prisma Client') {
            steps {
                sh 'npx prisma generate'
            }
        }

        stage('Build Next.js') {
            steps {
                sh 'npm run build'
            }
        }

        stage('Package Application') {
            steps {
                sh '''
                    set -eu

                    ARCHIVE="$WORKSPACE@tmp/daycare-${BUILD_NUMBER}.tar.gz"

                    mkdir -p "$WORKSPACE@tmp"

                    rm -f "$ARCHIVE"

                    tar -czf "$ARCHIVE" \
                      -C "$WORKSPACE" \
                      --exclude='./.git' \
                      --exclude='./node_modules' \
                      --exclude='./.env*' \
                      --exclude='./.npmrc' \
                      --exclude='./.aws' \
                      --exclude='./public/uploads' \
                      --exclude='./.next/cache' \
                      --exclude='./coverage' \
                      --exclude='./daycare-*.tar.gz' \
                      --exclude='*.sql' \
                      --exclude='*.backup' \
                      --exclude='*.pem' \
                      --exclude='*.key' \
                      --exclude='*.p12' \
                      --exclude='*.pfx' \
                      .

                    mv "$ARCHIVE" "$WORKSPACE/daycare-${BUILD_NUMBER}.tar.gz"

                    echo "Created deployment artifact:"
                    ls -lh "$WORKSPACE/daycare-${BUILD_NUMBER}.tar.gz"

                    if tar -tzf "$WORKSPACE/daycare-${BUILD_NUMBER}.tar.gz" |
                      grep -Ei '(^|/)([.]env[^/]*|[^/]*[.]sql|[^/]*[.]backup|[^/]*[.]pem|[^/]*[.]key|[^/]*[.]p12|[^/]*[.]pfx)$'; then

                        echo "ERROR: Sensitive file detected."
                        exit 1
                    fi

                    tar -tzf "$WORKSPACE/daycare-${BUILD_NUMBER}.tar.gz" |
                      grep -E '(^|/)scripts/deploy-production[.]sh$'

                    echo "Artifact security check passed."
                '''
            }
        }

        stage('Verify AWS Identity') {
            steps {
                sh '''
                    set -eu

                    aws sts get-caller-identity \
                      --region "$AWS_REGION"
                '''
            }
        }

        stage('Upload Artifact to S3') {
            steps {
                sh '''
                    set -eu

                    aws s3 cp \
                      "$WORKSPACE/daycare-${BUILD_NUMBER}.tar.gz" \
                      "s3://${ARTIFACT_BUCKET}/daycare/${BUILD_NUMBER}/daycare.tar.gz" \
                      --region "$AWS_REGION"

                    echo "Artifact uploaded successfully."
                '''
            }
        }

        stage('Verify S3 Artifact') {
            steps {
                sh '''
                    set -eu

                    aws s3api head-object \
                      --bucket "$ARTIFACT_BUCKET" \
                      --key "daycare/${BUILD_NUMBER}/daycare.tar.gz" \
                      --region "$AWS_REGION"

                    echo "S3 artifact verification passed."
                '''
            }
        }

        stage('Deploy to Production via SSM') {
            when {
                expression {
                    return params.DEPLOY_TO_PRODUCTION
                }
            }

            steps {
                script {

                    def buildNumber = env.BUILD_NUMBER

                    def commands = [
                        'set -Eeuo pipefail',

                        "ARTIFACT=/tmp/daycare-${buildNumber}.tar.gz",

                        "TMP=/tmp/daycare-deploy-${buildNumber}",

                        // Cleanup temporary files on success or failure.
                        'trap \'rm -rf "$TMP"; rm -f "$ARTIFACT"\' EXIT',

                        // Download the exact build artifact from S3.
                        "aws s3 cp s3://${env.ARTIFACT_BUCKET}/daycare/${buildNumber}/daycare.tar.gz \"\$ARTIFACT\" --region ${env.AWS_REGION}",

                        // Prepare deployment directory.
                        'rm -rf "$TMP"',
                        'mkdir -p "$TMP"',

                        // Extract artifact.
                        'tar -xzf "$ARTIFACT" -C "$TMP"',

                        // Verify deployment script.
                        "test -f \"\$TMP/scripts/deploy-production.sh\"",

                        // Execute deployment script.
                        "bash \"\$TMP/scripts/deploy-production.sh\" ${buildNumber}",

                        'echo "Deployment script completed successfully."'
                    ]

                    writeFile(
                        file: 'ssm-parameters.json',
                        text: groovy.json.JsonOutput.toJson([
                            commands: commands
                        ])
                    )

                    def commandId = sh(
                        script: '''
                            set -eu

                            aws ssm send-command \
                              --region "$AWS_REGION" \
                              --instance-ids "$PRODUCTION_INSTANCE_ID" \
                              --document-name AWS-RunShellScript \
                              --parameters file://ssm-parameters.json \
                              --timeout-seconds 3600 \
                              --comment "Day-Care production deployment build ${BUILD_NUMBER}" \
                              --query 'Command.CommandId' \
                              --output text
                        ''',
                        returnStdout: true
                    ).trim()

                    echo "SSM deployment command: ${commandId}"

                    def status = 'Pending'

                    timeout(time: 65, unit: 'MINUTES') {

                        while (!(status in [
                            'Success',
                            'Failed',
                            'TimedOut',
                            'Cancelled',
                            'DeliveryTimedOut',
                            'ExecutionTimedOut',
                            'Undeliverable',
                            'Terminated'
                        ])) {

                            sleep(time: 10, unit: 'SECONDS')

                            status = sh(
                                script: """
                                    aws ssm get-command-invocation \
                                      --region '${env.AWS_REGION}' \
                                      --command-id '${commandId}' \
                                      --instance-id '${env.PRODUCTION_INSTANCE_ID}' \
                                      --query 'Status' \
                                      --output text 2>/dev/null || echo Pending
                                """,
                                returnStdout: true
                            ).trim()

                            echo "Production deployment status: ${status}"
                        }
                    }

                    // Retrieve complete SSM result on failure.
                    if (status != 'Success') {

                        sh """
                            aws ssm get-command-invocation \
                              --region '${env.AWS_REGION}' \
                              --command-id '${commandId}' \
                              --instance-id '${env.PRODUCTION_INSTANCE_ID}' \
                              --query '{Status:Status,Details:StatusDetails,Output:StandardOutputContent,Error:StandardErrorContent}' \
                              --output json || true
                        """

                        error("Production deployment failed: ${status}")
                    }

                    // Verify SSM execution result.
                    sh """
                        aws ssm get-command-invocation \
                          --region '${env.AWS_REGION}' \
                          --command-id '${commandId}' \
                          --instance-id '${env.PRODUCTION_INSTANCE_ID}' \
                          --query '{Status:Status,ResponseCode:ResponseCode,Output:StandardOutputContent,Error:StandardErrorContent}' \
                          --output json
                    """

                    echo "SSM deployment completed successfully."
                }
            }
        }
    }

    post {

        success {
            echo 'Day-Care CI pipeline completed successfully.'

            script {
                if (params.DEPLOY_TO_PRODUCTION) {
                    echo 'Production deployment command completed successfully.'
                } else {
                    echo 'Production was NOT modified. Deployment parameter was false.'
                }
            }
        }

        failure {
            echo 'Pipeline failed. Check the failed stage and logs.'
        }

        always {
            // S3 is the artifact store. Do not retain huge packages in Jenkins.
            sh '''
                rm -f "$WORKSPACE"/daycare-*.tar.gz
                rm -f "$WORKSPACE"@tmp/daycare-*.tar.gz
            '''

            echo 'Jenkins workspace artifact cleanup completed.'
        }
    }
}
