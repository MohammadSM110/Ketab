/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-7e5eb42b'], (function (workbox) { 'use strict';

  importScripts("/sw-push.js");
  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "sw-push.js",
    "revision": "2c2c89744df423abbc9f5a032c9e694f"
  }, {
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "04ea40787be9e69b6f346728dbcd00d6"
  }, {
    "url": "pwa-512x512.png",
    "revision": "bef9ebaa99c5ac8f833b78f1ff0f0dd1"
  }, {
    "url": "pwa-192x192.png",
    "revision": "32987c343be8041fafccdedbd88eb8b3"
  }, {
    "url": "libroom-logo.png",
    "revision": "f076496918224dd1536ac6baeca3e1a1"
  }, {
    "url": "index.html",
    "revision": "3e0f717fce2ce7958b0c244f0a91b8c4"
  }, {
    "url": "icon.svg",
    "revision": "cf0f9cf69d75cc82dc228e04c9461138"
  }, {
    "url": "favicon.ico",
    "revision": "0716c716e6b6ca23aad49c0d72abc1d0"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "77ed1174fc71ec196b07a94af0925f16"
  }, {
    "url": "fonts/digi-hamishe-regular.woff2",
    "revision": "76191e1413816c4c8adb3b14557d7c60"
  }, {
    "url": "fonts/digi-hamishe-bold.woff2",
    "revision": "26bd841653300b17da1ca797404b1c2f"
  }, {
    "url": "covers/white-nights.webp",
    "revision": "06ac811db3fa874dd00e6bbd86356fbd"
  }, {
    "url": "covers/white-nights.jpg",
    "revision": "29b50479492429f7c88dd37318210703"
  }, {
    "url": "covers/when-nietzsche-wept.webp",
    "revision": "5b842b5826ddf1c1996be849a61857bc"
  }, {
    "url": "covers/when-nietzsche-wept.jpg",
    "revision": "62adaa0f5e9919db32ab0a34a7d2a164"
  }, {
    "url": "covers/ways-of-seeing.webp",
    "revision": "c38525ab829f55008cdaa25731d46ca8"
  }, {
    "url": "covers/ways-of-seeing.jpg",
    "revision": "0129d7288cfa74a8b1c53ccbce3738f1"
  }, {
    "url": "covers/unbearable-lightness.webp",
    "revision": "53c8d85f4d4b07d69edcd6a189725c63"
  }, {
    "url": "covers/unbearable-lightness.jpg",
    "revision": "a25644c4ede0e3cc76a68b56942e129b"
  }, {
    "url": "covers/thus-spoke-zarathustra.webp",
    "revision": "134c1a20acde5978edc88d268a52f192"
  }, {
    "url": "covers/thus-spoke-zarathustra.jpg",
    "revision": "b39d869306c8dbe475acca2cb9868c01"
  }, {
    "url": "covers/the-stranger.webp",
    "revision": "e7351e215e91d0412d9c111d95273423"
  }, {
    "url": "covers/the-stranger.jpg",
    "revision": "6d7868dd3e7e17d18caa2edc2a33c815"
  }, {
    "url": "covers/the-metamorphosis.webp",
    "revision": "719939e57ab90600a504d425b5b41b42"
  }, {
    "url": "covers/the-metamorphosis.jpg",
    "revision": "4a81d03abae8059e4b962e01a840bb50"
  }, {
    "url": "covers/the-clown.webp",
    "revision": "7d566f3000d4a78e93d33e7522f78a33"
  }, {
    "url": "covers/the-clown.jpg",
    "revision": "d98571020cf9977b7bdcb9d461f0edc8"
  }, {
    "url": "covers/the-blind-owl.webp",
    "revision": "311d9be2f826d8de384f74f4f12229a8"
  }, {
    "url": "covers/the-blind-owl.jpg",
    "revision": "f2d88115a48658d538eb1b00a93a6d92"
  }, {
    "url": "covers/the-alchemist.webp",
    "revision": "8684e1dbfb5d6347eaf7ab8cbb5478bd"
  }, {
    "url": "covers/the-alchemist.jpg",
    "revision": "d5a280cc0ff761f25ae7cdd6e2924c4a"
  }, {
    "url": "covers/symphony-of-the-dead.webp",
    "revision": "19055fe3bd3f1864a3287cdbaf0d10a7"
  }, {
    "url": "covers/symphony-of-the-dead.jpg",
    "revision": "4091dc84ece447c53018168a35378b38"
  }, {
    "url": "covers/pride-and-prejudice.webp",
    "revision": "3286982ab24890225f59a151f26297d1"
  }, {
    "url": "covers/pride-and-prejudice.jpg",
    "revision": "c89588bb6e604cf10bac79e2aaab26a9"
  }, {
    "url": "covers/mashrooteh.webp",
    "revision": "21945d2776477be7a8e777b62f845b46"
  }, {
    "url": "covers/mashrooteh.jpg",
    "revision": "b85aeb279e9a00eb9e4fa1967bfb7ec1"
  }, {
    "url": "covers/mans-search-for-meaning.webp",
    "revision": "d1db23f62de685cad6033dad3485c8b5"
  }, {
    "url": "covers/mans-search-for-meaning.jpg",
    "revision": "9110b416d3266c4aaf6f15734fe0c431"
  }, {
    "url": "covers/hundred-years-of-solitude.webp",
    "revision": "46cca1cd0fb47de0fa1862973ef736f2"
  }, {
    "url": "covers/hundred-years-of-solitude.jpg",
    "revision": "2570b15d964ddcbaffdbd7a8a5560b0f"
  }, {
    "url": "covers/her-eyes.webp",
    "revision": "dd83346d1e70e82e253c75546f8ea4c5"
  }, {
    "url": "covers/her-eyes.jpg",
    "revision": "f2eb3e75f17782fdc3e1575b07a13c18"
  }, {
    "url": "covers/hafez.webp",
    "revision": "fe521e491e9128d05c3aadda3c5f4a39"
  }, {
    "url": "covers/hafez.jpg",
    "revision": "b1b8f28ef61518ab17e51ce0715c32df"
  }, {
    "url": "covers/fraction-of-the-whole.webp",
    "revision": "bc5a5339d37030e1c7d4f67f589b2458"
  }, {
    "url": "covers/fraction-of-the-whole.jpg",
    "revision": "edb986340a508bf6682fba802a7a4061"
  }, {
    "url": "covers/crime-and-punishment.webp",
    "revision": "57e882bbbbf51791df56d144602168ab"
  }, {
    "url": "covers/crime-and-punishment.jpg",
    "revision": "46aa74b931f606e456ba738e9e4ddc58"
  }, {
    "url": "covers/blindness.webp",
    "revision": "371585347d67110db59dc326292dbc52"
  }, {
    "url": "covers/blindness.jpg",
    "revision": "0cfdf5cecce6e304404d7e6d5db07fb7"
  }, {
    "url": "covers/1984.webp",
    "revision": "0c8222a97e87df5c084af1e7ee3e4ae1"
  }, {
    "url": "covers/1984.jpg",
    "revision": "287764f57c01e0afde561b279ddb8998"
  }, {
    "url": "avatars/avatar-16.webp",
    "revision": "ebb562806d13ae1e581d3a5b352d790f"
  }, {
    "url": "avatars/avatar-16.png",
    "revision": "a3d8ca8d53eeb4bc2b7c66ca98dee1fd"
  }, {
    "url": "avatars/avatar-15.webp",
    "revision": "8556178695c774645345da21b06419af"
  }, {
    "url": "avatars/avatar-15.png",
    "revision": "835ce1b0c7c2689d421deb622c6b515b"
  }, {
    "url": "avatars/avatar-14.webp",
    "revision": "2946bbce0106bb2800218bcecf79641f"
  }, {
    "url": "avatars/avatar-14.png",
    "revision": "85bb377c8bb297a62fe9f0f92936b386"
  }, {
    "url": "avatars/avatar-13.webp",
    "revision": "310d17e68f86c23a55e8aab37269c30c"
  }, {
    "url": "avatars/avatar-13.png",
    "revision": "578fc82d4519b3ab7a6c35da1997c194"
  }, {
    "url": "avatars/avatar-12.webp",
    "revision": "edc11f6491f16787b07931550b577302"
  }, {
    "url": "avatars/avatar-12.png",
    "revision": "3e983049afa2f0fff98ab56779e5b703"
  }, {
    "url": "avatars/avatar-11.webp",
    "revision": "173ff11aa7051e9e6621589d3ed4a564"
  }, {
    "url": "avatars/avatar-11.png",
    "revision": "d703dcee537a93280687f99f416a25f0"
  }, {
    "url": "avatars/avatar-10.webp",
    "revision": "0cdef406b8f5a68c018d230e2a14f998"
  }, {
    "url": "avatars/avatar-10.png",
    "revision": "316104945039d805afd9db1e8edf4530"
  }, {
    "url": "avatars/avatar-09.webp",
    "revision": "ee9093ea319f9c40f6984df26bbfbc88"
  }, {
    "url": "avatars/avatar-09.png",
    "revision": "40a91530c7e4775bc03fa203e4c34570"
  }, {
    "url": "avatars/avatar-08.webp",
    "revision": "32d2f751f7e1df10845c8b0fbc870c65"
  }, {
    "url": "avatars/avatar-08.png",
    "revision": "83b501ee426470b36241db936e03d66c"
  }, {
    "url": "avatars/avatar-07.webp",
    "revision": "25fb27bba28108b8c1ba2ed7d263db23"
  }, {
    "url": "avatars/avatar-07.png",
    "revision": "f76e41cacb4c939cab30a9342d2cc4ab"
  }, {
    "url": "avatars/avatar-06.webp",
    "revision": "a6864a8a7af4eae5d703c4a15a758602"
  }, {
    "url": "avatars/avatar-06.png",
    "revision": "49e7d7dfbea9f5b7bd95714c0f678dce"
  }, {
    "url": "avatars/avatar-05.webp",
    "revision": "f22f3f15bbe492c8742e357d18e6e1d3"
  }, {
    "url": "avatars/avatar-05.png",
    "revision": "80f331f12dc37e2c9643345ece5c0f51"
  }, {
    "url": "avatars/avatar-04.webp",
    "revision": "9d17e5be2cc90c7d76debf8f43de579a"
  }, {
    "url": "avatars/avatar-04.png",
    "revision": "888d1ce77310fcafdab9ce128c6f86be"
  }, {
    "url": "avatars/avatar-03.webp",
    "revision": "5d704072a09292f8d61492fd67c2d963"
  }, {
    "url": "avatars/avatar-03.png",
    "revision": "6502b6b815d6aefd2fff1a40babd6050"
  }, {
    "url": "avatars/avatar-02.webp",
    "revision": "86db2f2e21e5840a9bf08703fe867326"
  }, {
    "url": "avatars/avatar-02.png",
    "revision": "6c036e848fe60646b282015601f3a3d5"
  }, {
    "url": "avatars/avatar-01.webp",
    "revision": "f8e232cfdd48544371ef3ed2f4c60422"
  }, {
    "url": "avatars/avatar-01.png",
    "revision": "f98d2cc0e0771f2c6b8c64e16ee4024a"
  }, {
    "url": "assets/web-W5dNdKzD.js",
    "revision": null
  }, {
    "url": "assets/web-B5znJP48.js",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-800-normal-CxbopLd3.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-800-normal-BkoGl_sr.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-700-normal-CV6qDkkj.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-700-normal-BCh_uG_5.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-600-normal-Y4VTTRme.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-600-normal-5YsyKbU1.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-500-normal-DiU8zqi-.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-500-normal-CvE5C8T-.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-400-normal-Cg2kxhWu.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-vietnamese-400-normal-B8TCSmUq.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-800-normal-BPkb-LBK.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-800-normal-B6BjB2Ju.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-700-normal-BajbvANd.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-700-normal-8-d-IyIQ.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-600-normal-DQgPU_Cg.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-600-normal-B0WRRYJ1.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-500-normal-CqEEAICU.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-500-normal-9VZagAe1.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-400-normal-D127hM_v.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-ext-400-normal-2ppkqaOR.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-800-normal-CusIZhrK.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-800-normal-BRNHt2w0.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-700-normal-DqEcQeE5.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-700-normal-CfpNZvy6.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-600-normal-DLTa1BUW.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-600-normal-BR_Ojra4.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-500-normal-DYtqi0QS.woff",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-500-normal-Bf-nb4oT.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-400-normal-Dhut76fR.woff2",
    "revision": null
  }, {
    "url": "assets/plus-jakarta-sans-latin-400-normal-BDKaGhyp.woff",
    "revision": null
  }, {
    "url": "assets/p-ZjP4CjeZ-DJ1DGIsW.js",
    "revision": null
  }, {
    "url": "assets/p-YNnH1_Hs-CK77ZKjK.js",
    "revision": null
  }, {
    "url": "assets/p-DD92Fw3n-CTFK1QFH.js",
    "revision": null
  }, {
    "url": "assets/p-Ct2aBEue-DSA0eRZM.js",
    "revision": null
  }, {
    "url": "assets/p-C1AxSUnp-D3-Q8pIS.js",
    "revision": null
  }, {
    "url": "assets/p-BVNUhOOf-0j3xfX8c.js",
    "revision": null
  }, {
    "url": "assets/modern_onboarding_mic_1795872242294-C1yiCQ09.jpg",
    "revision": null
  }, {
    "url": "assets/modern_onboarding_discover_1795872243362-BffJdW7l.jpg",
    "revision": null
  }, {
    "url": "assets/modern_onboarding_club_1795872240559-DkZ8eH5y.jpg",
    "revision": null
  }, {
    "url": "assets/index-CwiNi0UP.css",
    "revision": null
  }, {
    "url": "assets/index-BiobDnS3.js",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-ext-700-normal-C7GcWn11.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-ext-700-normal-BSbyEp0V.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-ext-600-normal-DjDAeNQD.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-ext-600-normal-DT29Q8HW.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-ext-500-normal-eJxPnL1P.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-ext-500-normal-Ck_W4G78.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-ext-400-normal-BpLfq-63.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-ext-400-normal-BeVLg08x.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-700-normal-Cl4F7CZR.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-700-normal-BzSf6GNr.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-600-normal-KrqB56Mw.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-600-normal-Dk5eISD_.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-500-normal-Cd6jVIg7.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-500-normal-BletK1Hp.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-400-normal-CFZh1unN.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-latin-400-normal-Bo5KPYvw.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-arabic-700-normal-DrtBj6UE.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-arabic-700-normal-9rXc6cUL.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-arabic-600-normal-MJZ0liF5.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-arabic-600-normal-0pRdybE_.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-arabic-500-normal-DPXcppbm.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-arabic-500-normal-C4MQITzh.woff2",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-arabic-400-normal-EA1o-u_Q.woff",
    "revision": null
  }, {
    "url": "assets/ibm-plex-sans-arabic-arabic-400-normal-CyU-ddYS.woff2",
    "revision": null
  }, {
    "url": "assets/fraunces-vietnamese-900-normal-BwLbQoNo.woff2",
    "revision": null
  }, {
    "url": "assets/fraunces-vietnamese-900-normal-22-IZO0F.woff",
    "revision": null
  }, {
    "url": "assets/fraunces-vietnamese-700-normal-DxawQjq2.woff",
    "revision": null
  }, {
    "url": "assets/fraunces-vietnamese-700-normal-DH94m5DZ.woff2",
    "revision": null
  }, {
    "url": "assets/fraunces-vietnamese-600-normal-DlAl5EAR.woff",
    "revision": null
  }, {
    "url": "assets/fraunces-vietnamese-600-normal-BjlAJixd.woff2",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-ext-900-normal-B8j5GSzS.woff2",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-ext-900-normal-B2hmprcz.woff",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-ext-700-normal-DuBstVeD.woff",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-ext-700-normal-CanUGppC.woff2",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-ext-600-normal-BtzmzP0X.woff2",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-ext-600-normal-B0Dy4lqi.woff",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-900-normal-DmBL83SS.woff2",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-900-normal-D67OkaMf.woff",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-700-normal-DTjk5d1Q.woff",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-700-normal-CEOla-zY.woff2",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-600-normal-DL5QCzvS.woff",
    "revision": null
  }, {
    "url": "assets/fraunces-latin-600-normal-BFCDtZfi.woff2",
    "revision": null
  }, {
    "url": "assets/amiri-latin-ext-700-normal-Ck-lxu84.woff",
    "revision": null
  }, {
    "url": "assets/amiri-latin-ext-700-normal-ByFuOT8o.woff2",
    "revision": null
  }, {
    "url": "assets/amiri-latin-700-normal-DIjoEGk6.woff2",
    "revision": null
  }, {
    "url": "assets/amiri-latin-700-normal-BH9dHmOv.woff",
    "revision": null
  }, {
    "url": "assets/amiri-arabic-700-normal-dUd6sHq-.woff",
    "revision": null
  }, {
    "url": "assets/amiri-arabic-700-normal-D8FrblyB.woff2",
    "revision": null
  }, {
    "url": "assets/abstract_single_male_signin_1795875086537-DsLY_WgW.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/eaa60a4f651ed28e09f02855fd8ee125_fcfb8767.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_1405-08-07_at_13.02.40_a341d8d1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_1405-08-07_at_12.33.03_6d213cf5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Pastel_Reading_Community_Avatar_Sheet_5510749b.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "77ed1174fc71ec196b07a94af0925f16"
  }, {
    "url": "favicon.ico",
    "revision": "0716c716e6b6ca23aad49c0d72abc1d0"
  }, {
    "url": "icon.svg",
    "revision": "cf0f9cf69d75cc82dc228e04c9461138"
  }, {
    "url": "pwa-192x192.png",
    "revision": "32987c343be8041fafccdedbd88eb8b3"
  }, {
    "url": "pwa-512x512.png",
    "revision": "bef9ebaa99c5ac8f833b78f1ff0f0dd1"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "04ea40787be9e69b6f346728dbcd00d6"
  }, {
    "url": "manifest.webmanifest",
    "revision": "5ca02c9c5b96b2cc5ce6a08bc7d9dbd7"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));

}));
