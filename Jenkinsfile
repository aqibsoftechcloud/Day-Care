pipeline {
    agent any

    tools {
        nodejs 'NodeJS-22'
    }

    environment {
        AWS_REGION = 'ap-south-1'

        // Private Jenkins deployment artifact bucket
        ARTIFACT_BUCKET = 'daycare-jenkins-artifacts-773475891350'

        // Day-Care media and image bucket
        S3_BUCKET_NAME = 'daycare-media-773475891350'
        S3_PUBLIC_BASE_URL = 'https://db9xptc6yy4zm.cloudfront.net'

        // Use Jenkins EC2 IAM role, not shared AWS credentials
        AWS_SHARED_CREDENTIALS_FILE = '/dev/null'

        // Temporary build-only values, NOT production credentials
        DB_HOST = '127.0.0.1'
        DB_PORT = '3306'
        DB_USER = 'build'
        DB_PASSWORD = 'build-only-password'
        DB_NAME = 'build'
        DATABASE_URL = 'mysql://build:build-only-password@127.0.0.1:3306/build'

        JWT_SECRET = 'build-only-placeholder-jwt-secret'
        AI_CONFIG_ENCRYPTION_KEY = 'build-only-placeholder-encryption-key'
        USER_ID_ENCRYPTION_KEY = 'build-only-placeholder-user-key'

        NEXT_PUBLIC_SITE_URL = 'https://15.252.182.87'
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
                sh '''
                    node --version
                    npm --version
                '''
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

                    tar -czf daycare-${BUILD_NUMBER}.tar.gz \
                      --exclude='./.git' \
                      --exclude='./node_modules' \
                      --exclude='./.env*' \
                      --exclude='./public/uploads' \
                      --exclude='./.next/cache' \
                      --exclude='*.sql' \
                      --exclude='*.backup' \
                      --exclude='*.pem' \
                      --exclude='./coverage' \
                      .

                    echo "Artifact contents:"
                    tar -tzf daycare-${BUILD_NUMBER}.tar.gz | head -40
                '''
            }
        }

        stage('Upload Artifact to S3') {
            steps {
                sh '''
                    set -eu

                    aws s3 cp daycare-${BUILD_NUMBER}.tar.gz \
                      s3://${ARTIFACT_BUCKET}/daycare/${BUILD_NUMBER}/daycare.tar.gz \
                      --region ${AWS_REGION}
                '''
            }
        }
    }

    post {
        success {
            echo 'Day-Care build successful.'
            echo 'Deployment artifact uploaded to private S3.'
            echo 'Production application was not modified.'
        }

        failure {
            echo 'Pipeline failed. Production application remains unchanged.'
        }

        always {
            archiveArtifacts(
                artifacts: 'daycare-*.tar.gz',
                allowEmptyArchive: true
            )
        }
    }
}
