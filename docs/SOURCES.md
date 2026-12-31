# 근거와 출처

## 설명문
| 내용 | 근거 |
|---|---|
| 한국민속촌 1974년 개원, 건물 약 270채 | [국가기록원: 한국민속촌](https://theme.archives.go.kr/next/koreaOfRecord/KFV.do) |
| 관아는 원주 선화당과 과천 현아 등을 고증해 재구성, 동헌은 수령이 업무를 보던 중심 건물 | [한국민족문화대백과: 동헌](https://encykorea.aks.ac.kr/Article/E0016890), [한국민족문화대백과: 한국민속촌](https://encykorea.aks.ac.kr/Article/E0061180) |
| 용구는 옛 지명, 조선 태종 때 처인과 합쳐 용인 (기록에 따라 1413년 또는 1414년이라 "15세기 초"로 적음) | [한국민족문화대백과: 용인](https://encykorea.aks.ac.kr/Article/E0039641), [조선왕조실록 전문사전: 용인현](https://dh.aks.ac.kr/sillokwiki/index.php/%EC%9A%A9%EC%9D%B8%ED%98%84%28%E9%BE%8D%E4%BB%81%E7%B8%A3%29) |
| 농악, 2014년 유네스코 인류무형문화유산 대표목록 | [UNESCO: Nongak](https://ich.unesco.org/en/RL/nongak-community-band-music-dance-and-rituals-in-the-republic-of-korea-00717) |
| 공연장에서 열리는 공연 | [한국민속촌: 공연](https://www.koreanfolk.co.kr/entertainment/performance) |

행랑, 곁채, 문루의 북, 정자, 형틀의 쓰임은 조선 시대 관아 건축의 일반적인 설명입니다. 민속촌의 안내판 문구를 옮긴 것이 아니며, 징원문의 뜻풀이는 한자를 글자대로 푼 것입니다.

## 장소를 재는 데 참고한 자료 (파일에는 들어 있지 않음)
- 위성사진: 카카오맵
- 360도 사진: 한국민속촌 누리집의 [VR 투어](https://www.koreanfolk.co.kr/about/vr) (2019년 10월 촬영)

## 지형
[Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)를 가공했습니다. 이 지역의 원자료는 미국 지질조사국(USGS)이 제공하는 SRTM입니다. `src/core/hilldata.js`(가까운 산), `public/assets/env/hills.bin`(먼 능선).

## 음악
| 곡 | 원본 녹음 (국립국악원, 국악기 디지털 음원, 악구) |
|---|---|
| `gayageum-jinyang` | 성금련류 가야금산조 진양조 01-12 (s1-001-001 ~ 012) |
| `cheongseong` | 청성곡 010-050, 1장 1-2장단 (w3-190-010 ~ 050) |
| `geomungo-jinyang` | 한갑득류 거문고산조 진양조 01-08 (S2-001-001 ~ 008) |
| `daegeum-jinyang` | 대금산조 진양조 01-09 (w3-001-001 ~ 009) |
| `gayageum-jungmori` | 성금련류 가야금산조 중모리 01-09 (s1-001-013 ~ 022) |
| `geomungo-jungmori` | 한갑득류 거문고산조 중모리 01-10, 14 (S2-001-015 ~ 024, 028) |
| 반주 | 민속악반주 진양 유형 1, 2, 4, 5, 중모리 유형 1, 3, 4, 5 (m1-001-a, c) |

내려받는 곳: https://www.gugak.go.kr/digitaleum/ . 이용 조건: [공공누리 제1유형(출처표시)](https://www.kogl.or.kr/info/licenseType1.do). 악구를 순서대로 이어 붙였고, 장구는 독주 악기의 빠르기에 맞춰 다시 놓았으며, 울림을 조금 더했습니다. 산조 전 바탕이 아니라 대표 가락을 모은 것입니다.

장단과 음계 설명은 [한국민족문화대백과: 가야금산조](https://encykorea.aks.ac.kr/Article/E0000266), [위키백과: 거문고](https://ko.wikipedia.org/wiki/거문고), [위키백과: 대금](https://ko.wikipedia.org/wiki/대금)을 참고했습니다.
