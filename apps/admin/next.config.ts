import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { NextConfig } from 'next';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const nextConfig: NextConfig = {
  // 공통 로직(packages/shared)은 TypeScript 원본을 그대로 가져다 쓴다
  transpilePackages: ['@fandspa/shared'],
  // 모노레포 루트 (공통 로직이 data/ 폴더의 샘플 JSON 을 읽기 때문)
  turbopack: { root },
  // 관리자 사이트를 인터넷에 올렸을 때를 위한 기본 보안 설정
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' }, // 다른 사이트 안에 끼워 넣어 속이는 공격 막기
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' }, // 검색 엔진에 관리자 화면이 나오지 않게
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
