import * as WebSocket from 'ws';
import {
  WebSocketAdapter,
  INestApplicationContext,
  Logger,
} from '@nestjs/common';
import { MessageMappingProperties } from '@nestjs/websockets';
import { Observable, fromEvent, EMPTY } from 'rxjs';
import { mergeMap, filter } from 'rxjs/operators';

const https = require('https');
const fs = require('fs');
const WebSocket = require('ws');

//import { CERT_FILE, KEY_FILE } from './common/constants/common.constants';

export class WssAdapter implements WebSocketAdapter {
  constructor(private app: INestApplicationContext) {}

  create(port: number, options: any = {}): any {
    /*const server = https.createServer({
      cert: fs.readFileSync(CERT_FILE),
      key: fs.readFileSync(KEY_FILE),
      rejectUnauthorized: false,
    });*/
    //const wss = new WebSocket.Server();
    //wss.listen(port);
    return new WebSocket.Server({ port: 9099 });
  }

  bindClientConnect(server, callback: Function) {
    server.on('connection', callback);
  }

  bindMessageHandlers(
    client: WebSocket,
    handlers: MessageMappingProperties[],
    process: (data: any) => Observable<any>,
  ) {
    fromEvent(client, 'message')
      .pipe(
        mergeMap((data) => this.bindMessageHandler(data, handlers, process)),
        filter((result) => result),
      )
      .subscribe((response) => client.send(JSON.stringify(response)));
  }

  bindMessageHandler(
    buffer,
    handlers: MessageMappingProperties[],
    process: (data: any) => Observable<any>,
  ): Observable<any> {
    let message: any;
    try {
      message = JSON.parse(buffer.data.replace(/[^\x20-\x7E]/g, ''));
    } catch (err) {
      console.error(err);
      console.error(
        'bindMessageHandler ERROR OCCURED WHILE PARSING JSON ' + buffer.data,
      );
      return EMPTY;
    }
    const messageHandler = handlers.find(
      (handler) => handler.message === message.event,
    );
    if (!messageHandler) {
      return EMPTY;
    }
    return process(messageHandler.callback(message.data));
  }

  close(server) {
    server.close();
  }
}
