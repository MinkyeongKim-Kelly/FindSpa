import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { NextConfig } from 'next';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const nextConfig: NextConfig = {
  // 공통 로직(packages/shared)은 TypeScript 원본을 그대로 가져다 쓴다
  transpilePackages: ['@fandspa/shared'],
  // 모노레포 루트 (공통 로직이 data/ 폴더의 샘플 JSON 을 읽기 때문)
  turbopack: { root },
};

export default nextConfig;
