package br.com.thiaguinhosolucoes.arcade;
import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Real WebView and official public pages. No profile credentials or gameplay writes. */
public final class OfficialSmoke extends Instrumentation {
    private MainActivity activity;
    @Override public void onCreate(Bundle args){super.onCreate(args);start();}
    private String eval(String code) throws Exception {
        AtomicReference<String> out = new AtomicReference<>();
        CountDownLatch done = new CountDownLatch(1);
        runOnMainSync(() -> activity.webView.evaluateJavascript(code, v -> {out.set(v);done.countDown();}));
        if(!done.await(15,TimeUnit.SECONDS)) throw new AssertionError("WebView evaluation timed out");
        return out.get();
    }
    private void require(boolean ok,String message){if(!ok)throw new AssertionError(message);}
    private void await(String expression,long seconds) throws Exception {
        long until=System.currentTimeMillis()+seconds*1000;
        while(System.currentTimeMillis()<until){
            if("true".equals(eval(expression)))return;
            Thread.sleep(500);
        }
        throw new AssertionError("Timeout: "+expression+" URL="+eval("location.href"));
    }
    @Override public void onStart(){
        Bundle result=new Bundle();
        try {
            Uri official=Uri.parse(MainActivity.CONSOLE_URL);
            require(MainActivity.isGameUrl(official),"official launcher URL refused");
            require(MainActivity.isGameUrl(Uri.parse("https://otthi-world-campanha-teste.vercel.app/games/otthi/")),"world refused");
            require(!MainActivity.isGameUrl(Uri.parse("https://tsvalencio-ia.github.io/ConsoleGames-Preview/arcade/")),"Preview origin accepted");
            require(!MainActivity.isGameUrl(Uri.parse("https://otthi-world-campanha-teste.vercel.app.evil.example/arcade/")),"lookalike accepted");
            require(!MainActivity.isGameUrl(Uri.parse("http://otthi-world-campanha-teste.vercel.app/arcade/")),"cleartext accepted");
            require(!MainActivity.isGameUrl(Uri.parse("https://fake@otthi-world-campanha-teste.vercel.app/arcade/")),"userinfo accepted");
            require(getTargetContext().getPackageName().equals("br.com.thiaguinhosolucoes.arcade.official"),"package not isolated");
            Intent intent=new Intent(getTargetContext(),MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity=(MainActivity)startActivitySync(intent);
            await("location.hostname==='otthi-world-campanha-teste.vercel.app' && location.pathname==='/arcade/' && document.querySelectorAll('#games-grid [data-game]').length===8",60);
            require("true".equals(eval("[...document.querySelectorAll(\'#games-grid [data-game]\')].map(x=>x.dataset.game).sort().join(\',\')===\'ar,boxe,danca,familia,kart,otthi,tenis,voo\'")),"eight game ids differ");
            require(getTargetContext().checkSelfPermission(android.Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED,"camera requested before choosing mode");
            require("true".equals(eval("!!document.querySelector('#profile-btn')")),"profile access absent");
            require("true".equals(eval("document.documentElement.scrollWidth<=innerWidth+2")),"portrait overflow");
            runOnMainSync(()->activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE));
            await("innerWidth>innerHeight && document.querySelectorAll('#games-grid [data-game]').length===8 && document.documentElement.scrollWidth<=innerWidth+2",40);
            require("true".equals(eval("(()=>{localStorage.setItem('ot_games_android_smoke','ok');return localStorage.getItem('ot_games_android_smoke')==='ok'})()")),"DOM storage missing");
            require("true".equals(eval("(()=>{const a=document.querySelector('[data-launch=otthi]');return a&&a.origin===location.origin&&(/^\\/games\\/(atualizar|otthi)\\/$/).test(new URL(a.href).pathname)})()")),"wrong game route");
            eval("document.querySelector('[data-launch=otthi]').click()");
            await("location.hostname==='otthi-world-campanha-teste.vercel.app' && location.pathname.startsWith('/games/')",40);
            // The updater may cache a large game. Test the live game entry directly, without playing or signing in.
            runOnMainSync(()->activity.webView.loadUrl("https://otthi-world-campanha-teste.vercel.app/games/otthi/?android=1"));
            await("location.pathname==='/games/otthi/' && document.documentElement.dataset.otthiBuild==='705.28.55-recuperacao-oficial' && !!document.querySelector('#accountBtn')",90);
            require("true".equals(eval("localStorage.getItem('ot_games_android_smoke')==='ok'")),"local storage changed on navigation");
            eval("localStorage.removeItem('ot_games_android_smoke')");
            result.putString("stream","OFFICIAL_ANDROID_SMOKE_PASS: installed, official HTTPS only, eight game cards, portrait and landscape, profile UI, normal OTThi route, official build, persistent origin. No authentication or gameplay.\n");
            finish(Activity.RESULT_OK,result);
        }catch(Throwable error){result.putString("stream",android.util.Log.getStackTraceString(error)+"\n");finish(Activity.RESULT_CANCELED,result);}
    }
}
