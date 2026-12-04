
pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
    }

    stages {

        stage('Checkout') {
            steps {
                echo 'Recuperation du code depuis GitHub...'
                checkout scm
            }
        }

        stage('Verification Docker') {
            steps {
                bat '''
                    docker --version
                    docker compose version
                '''
            }
        }

        stage('Preparation configuration') {
            steps {
                echo 'Preparation des variables d environnement...'

                withCredentials([
                    file(credentialsId: 'radius-backend-env',
                         variable: 'RADIUS_ENV_FILE')
                ]) {
                    bat '''
                        if not exist "backend\\backend" (
                            mkdir "backend\\backend"
                        )

                        copy /Y "%RADIUS_ENV_FILE%" "backend\\backend\\.env"
                    '''
                }
            }
        }

        stage('Validation Docker Compose') {
            steps {
                bat 'docker compose config --quiet'
            }
        }

        stage('Build des images') {
            steps {
                echo 'Construction des images Radius...'
                bat 'docker compose build'
            }
        }

        stage('Deploiement') {
            steps {
                echo 'Deploiement de Radius...'

                bat 'docker compose up -d --remove-orphans'
            }
        }

        stage('Verification') {
            steps {
                echo 'Verification des conteneurs...'
                bat 'docker compose ps'
            }
        }
    }

    post {
        success {
            echo 'DEPLOIEMENT RADIUS REUSSI !'
        }

        failure {
            echo 'ECHEC DU PIPELINE RADIUS !'

            bat 'docker compose logs --tail 50'
        }

        always {
            echo 'Fin du pipeline CI/CD Radius.'
        }
    }
}
