# Orbit: configuração nativa da integração de saúde

O projeto Capacitor está no repositório: `capacitor.config.json`, `ios/` e `android/`. O `webDir` é `public/`. O `appName` é `Orbit`. O `appId` é `com.dipaula.orbit` — identificador **provisório**, para confirmar com o Matheus e o Lançamento antes do registro na App Store e na Play. Não havia outro bundle id em `docs/`.

A frase da spec (`docs/specs/orbit-integracao-saude.md`, 08/12/2026) que diz que o repositório não tem projeto Capacitor ficou histórica. Este arquivo é o estado atual.

O site e a PWA continuam publicando só `public/`. O plugin não entra no deploy da Cloudflare Pages. `public/health-sync.js` só corre dentro do Capacitor (`Capacitor.isNativePlatform()`). Na web e na PWA não há pedido de permissão nem erro.

Pacotes, conferidos com `npm ls` (peer de `@capacitor/core` satisfeito em 9.2.0, sem conflito):

| Pacote | Versão | Papel |
|---|---|---|
| `@capacitor/core` | 9.2.0 | runtime |
| `@capacitor/cli` | 9.2.0 | devDependency; `engines.node` `>=24` |
| `@capacitor/ios` | 9.2.0 | peer `@capacitor/core` `^9.2.0` |
| `@capacitor/android` | 9.2.0 | peer `@capacitor/core` `^9.2.0` |
| `@capacitor/app` | 9.0.2 | peer `@capacitor/core` `>=9.0.0`; `appStateChange` em `health-sync.js` |
| `@capgo/capacitor-health` | 9.0.0 | peer `@capacitor/core` `^9.0.0` |

O JavaScript chama o plugin pelo bridge (`Capacitor.registerPlugin('Health')`), sem bundler. No aparelho, depois de `npx cap sync`, o mesmo `public/` é o `www` do app.

## O que o código já pede

- `requestAuthorization({ read: ['workouts'], write: [], requestHistoryAccess: true })`
- `checkAuthorization` com as mesmas opções, na abertura e ao voltar para primeiro plano
- `queryWorkouts` numa janela de **90 dias** no iOS e no Android quando o histórico é autorizado, e de **30 dias** quando o Android não concede `READ_HEALTH_DATA_HISTORY` (teto do Health Connect)
- Nenhum `saveSample` e nenhum outro tipo além de `workouts`

A janela de 90 dias é a releitura da spec (seção 5: 30 a 90 dias). A permissão de histórico é o que permite essa janela no Android. Fora dela, nada é apagado.

## iOS

Aplicado. Capability **HealthKit**, só leitura, sem Clinical Health Records e sem background delivery.

`ios/App/App/App.entitlements` tem só esta chave. O alvo App, nas configurações Debug e Release de `ios/App/App.xcodeproj/project.pbxproj`, usa `CODE_SIGN_ENTITLEMENTS = App/App.entitlements`.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.developer.healthkit</key>
  <true/>
</dict>
</plist>
```

`ios/App/App/Info.plist`: `CFBundleDisplayName` é `Orbit`. `CFBundleDevelopmentRegion` é `pt-BR`. A purpose string de leitura está aplicada, igual ao texto abaixo: a sincronização fica na conta do Orbit na nuvem, e a pessoa pode desconectar e apagar os treinos importados a qualquer momento. **Não** há `NSHealthUpdateUsageDescription`. **Não** há `healthkit` em `UIRequiredDeviceCapabilities` (a lista continua só com `armv7`). A integração é opcional.

```xml
<key>NSHealthShareUsageDescription</key>
<string>O Orbit lê os treinos do app Saúde (tipo, data, hora e duração) para marcar seus hábitos de treino e contar para as metas. Esses treinos são sincronizados com a sua conta do Orbit na nuvem. Você pode desconectar e apagar os treinos importados a qualquer momento, em Ajustes. Nada é usado para publicidade.</string>
```

O iOS não informa se a leitura foi negada. O app trata “sem dados” como estado normal.

### Backup e iCloud (Apple 5.1.3(ii))

Os treinos ficam no Supabase, na coleção `workouts` de `public.docs`, com `source: 'health'`. O ledger de hashes suprimidos também é publicado em `public.docs`, no documento `meta/health_ledger`. Essas cópias não são iCloud.

No aparelho, o WebView guarda o cache local — localStorage, inclusive a chave `compasso:health-ledger` (escopada por `user.id` quando há sessão) — em `Library/WebKit` e `Library/Application Support`. Em `ios/App/App/AppDelegate.swift`, `excludeWebViewStorageFromBackup()` cria cada um desses diretórios com `FileManager.default.createDirectory(at:withIntermediateDirectories:)` (`try?`, para uma falha não interromper o boot) e marca `URLResourceValues.isExcludedFromBackup = true`. A rotina roda em `application(_:didFinishLaunchingWithOptions:)` e de novo em `applicationDidEnterBackground(_:)`. Numa instalação nova as pastas ainda não existem no primeiro boot; criá-las ali faz a exclusão valer nesse lançamento, e repetir ao ir para segundo plano cobre diretórios criados durante a sessão. Os treinos ficam no Supabase, em `public.docs`, fora desse backup.

No Android, `android:allowBackup="false"` em `android/app/src/main/AndroidManifest.xml` deixa o Auto Backup de fora, para o mesmo armazenamento local do WebView não ir para o backup do aparelho.

**ITMS-90683.** O binário do plugin traz código de escrita. O primeiro upload ao TestFlight é a checagem: se o App Store Connect recusar com ITMS-90683, parar e decidir (a spec deixa o `capacitor-health` do mley como contingência). Não inventar um texto de escrita antes disso.

## Android

Aplicado em `android/app/src/main/AndroidManifest.xml`. O manifest do plugin declara dezenas de `READ_*` e `WRITE_*`. O app fica só com `READ_EXERCISE` (o plugin já declara; não remover) e com `READ_HEALTH_DATA_HISTORY` (acrescentada aqui). Tudo o mais sai com `tools:node="remove"`, para o merge não herdar escrita nem tipos que não lemos. Não há permissão de leitura de saúde em background (`READ_HEALTH_DATA_IN_BACKGROUND`).

O plugin já traz a `<queries>` do `com.google.android.apps.healthdata`, a activity `androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE` e o `activity-alias` `VIEW_PERMISSION_USAGE`. Esses três não foram copiados para o manifest do app e não devem ser removidos: entram pelo merge.

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <uses-permission android:name="android.permission.health.READ_HEALTH_DATA_HISTORY" />

    <uses-permission android:name="android.permission.health.READ_STEPS" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_STEPS" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_DISTANCE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_DISTANCE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_ACTIVE_CALORIES_BURNED" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_ACTIVE_CALORIES_BURNED" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_HEART_RATE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_HEART_RATE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_WEIGHT" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_WEIGHT" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_SLEEP" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_SLEEP" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_RESPIRATORY_RATE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_RESPIRATORY_RATE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_OXYGEN_SATURATION" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_OXYGEN_SATURATION" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_RESTING_HEART_RATE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_RESTING_HEART_RATE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_HEART_RATE_VARIABILITY" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_HEART_RATE_VARIABILITY" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_VO2_MAX" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_VO2_MAX" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_BLOOD_PRESSURE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_BLOOD_PRESSURE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_BLOOD_GLUCOSE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_BLOOD_GLUCOSE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_BODY_TEMPERATURE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_BODY_TEMPERATURE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_HEIGHT" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_HEIGHT" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_FLOORS_CLIMBED" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_FLOORS_CLIMBED" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_BODY_FAT" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_BODY_FAT" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_BASAL_BODY_TEMPERATURE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_BASAL_BODY_TEMPERATURE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_BASAL_METABOLIC_RATE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_BASAL_METABOLIC_RATE" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_TOTAL_CALORIES_BURNED" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_TOTAL_CALORIES_BURNED" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_MINDFULNESS" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_MINDFULNESS" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_HYDRATION" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_HYDRATION" tools:node="remove" />
    <uses-permission android:name="android.permission.health.READ_NUTRITION" tools:node="remove" />
    <uses-permission android:name="android.permission.health.WRITE_NUTRITION" tools:node="remove" />
</manifest>
```

`android/variables.gradle` (template do Capacitor 9.2.0, e o que o Health Connect deste plugin exige): `minSdkVersion = 26`, `compileSdkVersion = 37`, `targetSdkVersion = 37`. `android/app/build.gradle` aplica `minSdkVersion` e `targetSdkVersion` a partir desse arquivo. `compileSdk` usa `compileSdkVersion`.

`android/app/src/main/res/values/strings.xml`: `app_name` e `title_activity_main` são `Orbit`. `package_name` e `custom_url_scheme` são `com.dipaula.orbit`.

### `health_connect_privacy_policy_url`

`@capgo/capacitor-health` 9.0.0 procura, em `PermissionsRationaleActivity.getPrivacyPolicyUrl`, o recurso de string com o nome exato `health_connect_privacy_policy_url` (`resources.getIdentifier(..., "string", packageName)`). Se o identificador for 0, a activity cai em `file:///android_asset/public/privacypolicy.html`.

O app tem `public/privacidade.html`. `android/app/src/main/res/values/strings.xml` define `health_connect_privacy_policy_url` como `https://apporbit.com.br/privacidade`, a URL pública. O link “Privacy policy” da rationale do Health Connect abre essa URL. Enquanto a string existir, o plugin não usa o fallback dos assets.

### Texto da rationale e da declaração no Play Console

> O Orbit lê os treinos da Conexão Saúde (tipo, data, hora e duração) para marcar seus hábitos de treino e contar para as metas. Esses treinos são sincronizados com a sua conta do Orbit na nuvem. Você pode desconectar e apagar os treinos importados a qualquer momento, em Ajustes. Nada é usado para publicidade.

### Declaração Health Connect / Data safety

Declarar só o que o app lê: **Exercise**, mais o acesso ao histórico. Não declarar Distance, Active calories, Heart rate, Sleep nem rota. Health apps: “Activity and Fitness”. Data safety: Fitness info, coletado, finalidade funcionalidade do app, sem venda e sem publicidade. A opção “users can request that data be deleted” só se o fluxo de exclusão de conta que já existe no app for o que vai na build nativa. Conferir antes de marcar.

Android 13 ou inferior precisa do app Conexão Saúde instalado. Quando `Health.isAvailable()` vem falso, Ajustes mostra **Conexão Saúde · não instalada**, com o logo oficial e o link da Play Store (`com.google.android.apps.healthdata`).

### Abrir ajustes

- **Android:** `Health.openHealthConnectSettings()` abre a tela da Conexão Saúde (permissões ou instalação). Se a chamada falhar, o fallback é a ficha na Play Store. O plugin documenta que este método não faz nada no iOS.
- **iOS:** `App.openUrl({ url: 'app-settings:' })` abre a página do app nos Ajustes. O HealthKit não publica uma URL para a lista de permissão de leitura (`getRequestStatusForAuthorization` só diz se o pedido já foi apresentado, não se a leitura foi negada). Não usar esquemas privados (`prefs:`).

### Ícone do app Saúde

A licença "Developer Artwork License Agreement for HealthKit" não permite versionar nem distribuir o ícone fora da interface de um app iOS de quem é membro do Apple Developer Program. `public/apple-health-icon.png` está no `.gitignore`. No empacotamento do iOS, quem tem a licença copia o PNG oficial (SHA256 `83be5922e0e48ff8f46889b98a18bc2a56d3ac1ae77da7495d277d4a71a81ce6`, sem alterar os bytes) para o `www` do app, com esse nome. O site e a PWA não pedem o arquivo. Os dois logos da Conexão Saúde estão em `public/` e o teste confere o SHA256.

### Manifest merged

Conferir o manifest **merged** (não só o do app) antes de enviar à Play. Nesta máquina não há Android SDK, então o merge do Gradle não foi executado. Numa máquina com o SDK:

```bash
cd android
./gradlew :app:processDebugMainManifest
find app/build/intermediates -name AndroidManifest.xml -path '*merged*' -print
```

No arquivo merged, as permissões `android.permission.health.*` que podem restar são só `READ_EXERCISE` e `READ_HEALTH_DATA_HISTORY`. Não pode sobrar nenhum `WRITE_*`, nem `READ_DISTANCE`, `READ_ACTIVE_CALORIES_BURNED`, `READ_HEART_RATE`, outro `READ_*` de saúde, nem `READ_HEALTH_DATA_IN_BACKGROUND`. A `<queries>` do Health Connect, a activity `ACTION_SHOW_PERMISSIONS_RATIONALE` e o alias `VIEW_PERMISSION_USAGE` precisam continuar.

## Requisitos de build

O workflow de Pages (`.github/workflows/pages.yml`) usa Node 22 e só publica `public/`. Ele não instala o Capacitor nem compila iOS ou Android. Os `node scripts/verify-*.mjs` também não precisam do CLI.

### Node.js

Capacitor 9 exige **Node.js 24 ou mais recente** (`@capacitor/cli` `engines.node`: `>=24`). O Node 24 traz npm 11. O projeto foi gerado com Node 24.24.0.

```bash
npm install
npx cap sync
```

`npm install` baixa os pacotes. `npx cap sync` copia `public/` para os projetos nativos (essas cópias ficam no `.gitignore`) e reescreve `ios/App/CapApp-SPM/Package.swift`. Também reaponte o `Package.swift` de cada plugin dentro de `node_modules/` para o Capacitor local. Sem esse sync, o Xcode pode resolver o Capacitor pelo GitHub em vez de `node_modules/@capacitor/ios`.

Não versionar `node_modules/`.

### iOS

- macOS com **Xcode 27** ou mais novo (guia de atualização do Capacitor 9).
- **iOS deployment target 16.0**, no projeto e no alvo App (`IPHONEOS_DEPLOYMENT_TARGET`) e em `ios/App/CapApp-SPM/Package.swift` (`.iOS(.v16)`). O plugin declara o mesmo piso.
- **Swift Package Manager**, padrão do `npx cap add ios` no Capacitor 9. Não há `Podfile`. O symlink `ios/App/CapApp-SPM/symlinks/capacitor-ios` aponta para `node_modules/@capacitor/ios` e entra no git como symlink; `npm install` precisa existir antes do Xcode resolver o pacote. `ios/App/CapApp-SPM/Package.resolved` fica de fora do git.
- **CocoaPods** não é o projeto gerado. O plugin também publica `CapgoCapacitorHealth.podspec` (deployment target 16.0). Regenerar com CocoaPods só se alguém decidir de propósito: `npx cap add ios --packagemanager CocoaPods`. Este repositório fica no SPM.
- **Assinatura.** `CODE_SIGN_STYLE = Automatic`. Não há `DEVELOPMENT_TEAM` no projeto: o time se escolhe no Xcode, na máquina de quem assina. No App ID `com.dipaula.orbit` (provisório), ligar a capability HealthKit só de leitura, sem Clinical Health Records e sem background delivery. O entitlement do repositório é a única chave `com.apple.developer.healthkit`.
- **Ícone do app Saúde.** `public/apple-health-icon.png` está no `.gitignore` e não entra no repositório. Na máquina de build, copiar a arte oficial para esse caminho antes de `npx cap sync` quando a tela for usá-la. O sync leva `public/` para `ios/App/App/public`, que também fica de fora do git. A UI provisória de `health-sync.js` ainda não referencia o PNG.
- **ITMS-90683**, no primeiro upload, como descrito na seção de iOS.
- Ícone e splash do alvo iOS ainda são os do template do Capacitor. Trocar pela marca do Orbit é mudança visual e fica para um pedido explícito, antes da loja.

Abrir `ios/App/App.xcworkspace` não se aplica: com SPM o projeto é `ios/App/App.xcodeproj` (`npx cap open ios`).

### Android

- **JDK 21.** `android/app/capacitor.build.gradle` (gerado pelo sync) compila o app em Java 21. O plugin de saúde usa Java 21 e Kotlin JVM 21. Não usar JDK 25 para este Gradle: o Capacitor 9 fixou o wrapper para evitar esse problema.
- **Android Studio** que abra Android Gradle Plugin **9.4.1** (`android/build.gradle`) e o wrapper **Gradle 9.8.2** (`android/gradle/wrapper/gradle-wrapper.properties`), com Android SDK 37 instalado.
- **minSdk 26, compileSdk 37, targetSdk 37**, como em `android/variables.gradle`.
- `./gradlew` está no repositório. `android/local.properties` (caminho do SDK) não entra no git.
- Conferir o manifest merged com os comandos da seção anterior.
- Ícone e splash do Android ainda são os do template do Capacitor, no mesmo critério do iOS.

## O que falta antes do TestFlight e do teste fechado da Play

1. Confirmar o `appId` `com.dipaula.orbit` com o Matheus e o Lançamento e só então registrar o App ID e o application id nas lojas.
2. Escolher o time de assinatura da Apple e ligar o HealthKit nesse App ID.
3. Conferir que `https://apporbit.com.br/privacidade` publica o texto da spec (seção 7.2). A string `health_connect_privacy_policy_url` já aponta para essa URL.
4. Build de teste. Conferir o manifest merged, o ITMS-90683 e o identificador de fonte do Strava (`com.strava` no Android é o palpite da spec; no iOS não está confirmado).
5. Confirmar no aparelho que um treino marca o hábito com `autoW`, sobe a meta e a área, e que o mesmo treino vindo do Strava fica num registro só.
6. Copiar `public/apple-health-icon.png` só na máquina de build, sem commit.
7. Substituir ícone e splash do template quando houver pedido visual.

Não há migration. Os documentos usam a coleção `workouts` de `public.docs`, com `source: 'health'`, sob as RLS que já existem.
