import cookieParser from 'cookie-parser';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { doubleCsrf } from 'csrf-csrf';
import { env } from './config/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // app.enableCors({
  //   origin: [
  //     'http://localhost:3000', // Your local frontend
  //     'https://your-production-app.com', // Your deployed app
  //   ],
  //   methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
  //   credentials: true, // Required if you are using cookies/sessions
  // });
  app.enableCors();

  // const { doubleCsrfProtection } = doubleCsrf({
  //   getSecret: () => env.CSRF_SECRET,
  //   cookieName: 'x-csrf-token',
  //   cookieOptions: {
  //     httpOnly: true,
  //     sameSite: 'lax',
  //     secure: process.env.NODE_ENV === 'production',
  //   },
  //   size: 64,
  //   ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
  //   getCsrfTokenFromRequest: (req) => req.headers['x-csrf-token'],

  //   // ✅ FIX: Link the CSRF token to the user's session/cookie
  //   getSessionIdentifier: (req) => {
  //     return req.cookies?.access_token || '';
  //   },
  // });
  // app.use((req, res, next) => {
  //   const authHeader = req.headers.authorization;
  //   if (authHeader && authHeader.startsWith('Bearer ')) {
  //     return next();
  //   }
  //   return doubleCsrfProtection(req, res, next);
  // });

  app.useGlobalFilters(new HttpExceptionFilter());
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
