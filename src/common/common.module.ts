import { Global, Module } from '@nestjs/common';
import { CacheService } from './cache/cache.service';
import { RealtimeGateway } from './realtime/realtime.gateway';

@Global()
@Module({
  providers: [CacheService, RealtimeGateway],
  exports: [CacheService, RealtimeGateway],
})
export class CommonModule {}
