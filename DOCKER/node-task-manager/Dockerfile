#stage 1-- builder
FROM node:20-alpine AS builder
WORKDIR /proj
COPY package*.json ./
RUN npm install 
COPY . .


#Stage 2 -- Production
FROM node:20-alpine AS production
WORKDIR /proj
COPY --from=builder /proj/package*.json ./
COPY --from=builder /proj/node_modules ./node_modules
COPY --from=builder /proj ./

EXPOSE 3000 

CMD ["npm", "start"]

##########################################
#FROM node:20-alpine 
#WORKDIR /proj
#COPY package*.json ./
#RUN npm install
#COPY . .
#EXPOSE 3000
#CMD ["npm", "start"]

############### SHOWING DIFFERENCE IN IMAGES########################
#IMAGE              ID             DISK USAGE   CONTENT SIZE   EXTRA
#img-node:v1        a33a01cc11a5        199MB         49.1MB    U   [with multi-stage]
#node:20-alpine     fb4cd12c85ee        194MB         48.8MB
#python:3.12-slim   5b5fe805d367        179MB         45.4MB
#without-multi:v2   8b903e141728        209MB         50.9MB         [without multi-stage]
