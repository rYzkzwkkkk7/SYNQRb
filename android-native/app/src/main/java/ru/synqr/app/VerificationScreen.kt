package ru.synqr.app

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable internal fun VerificationScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Верификация бизнеса",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы отправить заявку.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var businesses by remember{mutableStateOf<List<Biz>>(emptyList())};var selected by remember{mutableStateOf<Biz?>(null)};var request by remember{mutableStateOf(JSONObject())}
        var link by remember{mutableStateOf("")};var error by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};val scope= rememberCoroutineScope()
        LaunchedEffect(user.id){businesses=runCatching{Api.myBusinesses(user)}.getOrDefault(emptyList());selected=businesses.firstOrNull()}
        LaunchedEffect(selected?.id){selected?.let{request=runCatching{Api.verificationRequest(user,it.id)}.getOrDefault(JSONObject())}}
        if(businesses.size>1)businesses.forEach{FilterChip(selected=selected?.id==it.id,onClick={selected=it},label={Text(it.name)})}
        selected?.let{
            Text(it.name,fontWeight=FontWeight.Bold,color=Ink)
            val status=request.optString("status")
            if(status.isNotBlank())SectionCard("Статус заявки",status+" · "+request.optString("reason"),Icons.Default.Verified){}
            if(status!="pending"&&status!="approved"){
                Text("Добавьте ссылку на официальный сайт, публичную страницу или документ, подтверждающий данные бизнеса.",color=Muted)
                OutlinedTextField(link,{link=it},label={Text("Ссылка для проверки")},modifier=Modifier.fillMaxWidth())
                if(error.isNotBlank())Text(error,color=Color.Red)
                Button(enabled=!busy&&link.startsWith("https://"),onClick={busy=true;scope.launch{runCatching{Api.requestVerification(user,selected!!.id,link)}.onSuccess{request=Api.verificationRequest(user,selected!!.id);link="";error=""}.onFailure{error=it.message?:"Не удалось отправить заявку"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Отправить на проверку")}
            }
        }
        if(businesses.isEmpty())Text("Сначала создайте карточку бизнеса.",color=Muted)
    }
}
