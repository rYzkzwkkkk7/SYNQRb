package ru.synqr.app

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.QrCodeScanner
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import com.google.zxing.integration.android.IntentIntegrator
import kotlinx.coroutines.launch

private tailrec fun Context.findActivity():Activity?=when(this){is Activity->this;is ContextWrapper->baseContext.findActivity();else->null}

@Composable internal fun QrScannerScreen(nav:NavHostController)=Page{
    BrandHeader(nav)
    Text("Сканировать QR",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    Text("Наведите камеру на QR-код бизнеса SYNQR. Карточка откроется отдельным экраном.",color=Muted)
    val context= LocalContext.current
    val scope= rememberCoroutineScope()
    var scanned by remember{mutableStateOf("")}
    var error by remember{mutableStateOf("")}
    val scanner= rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()){result->
        val value=result.data?.getStringExtra("SCAN_RESULT").orEmpty()
        if(result.resultCode==Activity.RESULT_OK&&value.isNotBlank()){
            scanned=value;error=""
            val slug=Regex("""synqr\.ru/#/b/([^/?#]+)""",RegexOption.IGNORE_CASE).find(value)?.groupValues?.getOrNull(1)
            if(slug!=null)scope.launch{
                runCatching{Api.businesses().firstOrNull{it.slug.equals(slug,true)}}.onSuccess{biz->
                    if(biz!=null)nav.navigate("business/${biz.id}") else error="QR найден, но бизнес не опубликован или ссылка устарела."
                }.onFailure{error=it.message?:"Не удалось открыть карточку"}
            }else if(value.startsWith("https://")||value.startsWith("http://")){
                runCatching{context.startActivity(Intent(Intent.ACTION_VIEW,android.net.Uri.parse(value)))}.onFailure{error="Не удалось открыть ссылку"}
            }
        }
    }
    Button(onClick={
        val activity=context.findActivity()
        if(activity==null)error="Не удалось открыть камеру на этом устройстве."
        else scanner.launch(IntentIntegrator(activity).setDesiredBarcodeFormats(IntentIntegrator.QR_CODE).setPrompt("Наведите камеру на QR-код SYNQR").setBeepEnabled(false).setOrientationLocked(false).createScanIntent())
    },modifier=Modifier.fillMaxWidth()){Icon(Icons.Default.QrCodeScanner,null);Spacer(Modifier.width(8.dp));Text("Открыть камеру")}
    if(scanned.isNotBlank())Text("Считано: $scanned",color=Muted)
    if(error.isNotBlank())Text(error,color=Color.Red)
}
