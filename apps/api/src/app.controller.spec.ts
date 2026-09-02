import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('health', () => {
    it('returns the stable API scaffold availability payload', () => {
      const getHealth = Reflect.get(appController, 'getHealth');

      expect(getHealth).toEqual(expect.any(Function));

      if (typeof getHealth === 'function') {
        expect(getHealth.call(appController)).toEqual({
          status: 'ok',
          service: 'resqcity-api',
        });
      }
    });
  });
});
