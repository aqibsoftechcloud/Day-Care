
pipeline {
    agent any

    tools {
        nodejs 'NodeJS-22'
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
                    aws sts get-caller-identity --region "$AWS_REGION"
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

        // Wait indefinitely until a person approves or aborts.
        stage('Manual Production Approval') {
            steps {
                script {
                    input(
                        message: "CI and artifact checks passed. Approve deployment of Day-Care build ${env.BUILD_NUMBER} (commit ${env.GIT_COMMIT}) to PRODUCTION?",
                        ok: 'Approve deployment'
                    )

                    echo "Production deployment approved for build ${env.BUILD_NUMBER}."
                }
            }
        }

        stage('Deploy to Production via SSM') {
            steps {
                script {
                    def buildNumber = env.BUILD_NUMBER

                    def commands = [
                        'set -Eeuo pipefail',
                        "ARTIFACT=/tmp/daycare-${buildNumber}.tar.gz",
                        "TMP=/tmp/daycare-deploy-${buildNumber}",
                        'trap \'rm -rf "$TMP"; rm -f "$ARTIFACT"\' EXIT',

                        "aws s3 cp s3://${env.ARTIFACT_BUCKET}/daycare/${buildNumber}/daycare.tar.gz \"\$ARTIFACT\" --region ${env.AWS_REGION}",

                        'rm -rf "$TMP"',
                        'mkdir -p "$TMP"',
                        'tar -xzf "$ARTIFACT" -C "$TMP"',
                        "test -f \"\$TMP/scripts/deploy-production.sh\"",
                        "bash \"\$TMP/scripts/deploy-production.sh\" ${buildNumber}",
                        'echo "Deployment script completed successfully."'
                    ]

                    writeFile(
                        file: 'ssm-parameters.json',
                        text: groovy.json.JsonOutput.toJson([
                            commands: commands,
                            executionTimeout: ['900']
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
                              --timeout-seconds 900 \
                              --comment "Day-Care production deployment build ${BUILD_NUMBER}" \
                              --query 'Command.CommandId' \
                              --output text
                        ''',
                        returnStdout: true
                    ).trim()

                    echo "SSM deployment command: ${commandId}"

                    def status = 'Pending'

                    timeout(time: 16, unit: 'MINUTES') {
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
                            sleep(time: 5, unit: 'SECONDS')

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
            echo 'Manual approval was granted and the production deployment stage completed successfully.'
        }

        failure {
            echo 'Pipeline failed. Check the failed stage and logs.'
        }

        always {
            sh '''
                rm -f "$WORKSPACE"/daycare-*.tar.gz
                rm -f "$WORKSPACE"@tmp/daycare-*.tar.gz
            '''

            echo 'Jenkins workspace artifact cleanup completed.'
        }
    }
}
