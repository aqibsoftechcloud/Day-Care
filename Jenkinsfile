pipeline {
    agent any

    tools {
        nodejs 'NodeJS-22'
    }

    parameters {
        booleanParam(
            name: 'DEPLOY_TO_PRODUCTION',
            defaultValue: false,
            description: 'Deploy to production only after build and artifact validation.'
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

        // Production Elastic IP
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

                    mkdir -p "${WORKSPACE}@tmp"
                    ARCHIVE="${WORKSPACE}@tmp/daycare-${BUILD_NUMBER}.tar.gz"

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
                      --exclude='*.sql' \
                      --exclude='*.backup' \
                      --exclude='*.pem' \
                      --exclude='*.key' \
                      --exclude='*.p12' \
                      --exclude='*.pfx' \
                      .

                    mv "$ARCHIVE" "$WORKSPACE/daycare-${BUILD_NUMBER}.tar.gz"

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
                      "daycare-${BUILD_NUMBER}.tar.gz" \
                      "s3://${ARTIFACT_BUCKET}/daycare/${BUILD_NUMBER}/daycare.tar.gz" \
                      --region "$AWS_REGION"

                    echo "Artifact uploaded successfully."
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

                    def commands = [
                        'set -Eeuo pipefail',

                        "ARTIFACT=/tmp/daycare-${env.BUILD_NUMBER}.tar.gz",

                        "TMP=/tmp/daycare-deploy-${env.BUILD_NUMBER}",

                        // Automatically clean temporary files on success or failure.
                        'trap \'rm -rf "$TMP"; rm -f "$ARTIFACT"\' EXIT',

                        // Download artifact from private S3.
                        "aws s3 cp s3://${env.ARTIFACT_BUCKET}/daycare/${env.BUILD_NUMBER}/daycare.tar.gz \"\\$ARTIFACT\" --region ${env.AWS_REGION}",

                        'rm -rf "$TMP"',

                        'mkdir -p "$TMP"',

                        // Extract deployment artifact.
                        'tar -xzf "$ARTIFACT" -C "$TMP"',

                        // Verify deployment script exists.
                        "test -f \"\\$TMP/scripts/deploy-production.sh\"",

                        // Run production deployment script.
                        "bash \"\\$TMP/scripts/deploy-production.sh\" ${env.BUILD_NUMBER}"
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

                    echo "Production deployment completed successfully."
                }
            }
        }
    }

    post {

        success {
            echo 'Day-Care CI pipeline completed successfully.'
            echo 'Artifact uploaded to private S3.'

            script {
                if (params.DEPLOY_TO_PRODUCTION) {
                    echo 'Production deployment completed.'
                } else {
                    echo 'Production was NOT modified. Deployment parameter was false.'
                }
            }
        }

        failure {
            echo 'Pipeline failed. Check the failed stage and logs.'
        }

        always {
            archiveArtifacts(
                artifacts: 'daycare-*.tar.gz',
                allowEmptyArchive: true
            )
        }
    }
}
