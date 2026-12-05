package ru.synqr.app

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable internal fun SecurityScreen(user:SynqrUser?,nav:NavHostController,onDeleted:()->Unit)=Page{
    BrandHeader(nav);Text("Безопасность аккаунта",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы управлять безопасностью.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        val context= LocalContext.current;var telegramId by remember{mutableStateOf("")};var enabled by remember{mutableStateOf(false)};var code by remember{mutableStateOf("")};var confirmDelete by remember{mutableStateOf(false)}
        var history by remember{mutableStateOf<List<JSONObject>>(emptyList())};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var error by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
        suspend fun refresh(){val s=Api.telegramSettings(user);telegramId=s.optString("telegram_id");enabled=s.optBoolean("telegram_2fa_enabled");history=Api.telegramActivity(user)}
        LaunchedEffect(user.id){runCatching{refresh()}.onFailure{error=it.message?:"Ошибка загрузки"}}
        Text("Email: ${user.email}",color=Muted)
        Text("Привязка Telegram",fontWeight=FontWeight.Bold,color=Ink)
        if(telegramId.isBlank()){
            Text("Откройте бота SYNQR в Telegram и отправьте команду /auth. Бот выдаст одноразовый код привязки.",color=Muted)
            OutlinedButton(onClick={context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://t.me/synqragent")))},modifier=Modifier.fillMaxWidth()){Text("Открыть @synqragent")}
            OutlinedTextField(code,{code=it.filter(Char::isDigit).take(6)},label={Text("Код привязки из Telegram")},modifier=Modifier.fillMaxWidth())
            Button(enabled=!busy&&code.length==6,onClick={busy=true;scope.launch{try{Api.verifyTelegramCode(user,code);message="Telegram привязан";code="";refresh()}catch(e:Exception){error=e.message?:"Не удалось привязать"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Подтвердить привязку")}
        }else{
            Text("Telegram подключён · ID $telegramId",color=Teal)
            Row(verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){Text("Двухфакторная защита через Telegram",color=Ink,modifier=Modifier.weight(1f));Switch(checked=enabled,onCheckedChange={value->busy=true;scope.launch{runCatching{Api.setTelegram2fa(user,value)}.onSuccess{enabled=value;message=if(value)"2FA включена" else "2FA выключена"}.onFailure{error=it.message?:"Ошибка настройки"};busy=false}})}
            Text("При следующем входе после email и пароля потребуется одноразовый код из Telegram.",color=Muted,fontSize=12.sp)
        }
        TextButton(onClick={busy=true;scope.launch{runCatching{Api.sendPasswordReset(user.email)}.onSuccess{message="Письмо для смены пароля отправлено"}.onFailure{error=it.message?:"Не удалось отправить письмо"};busy=false}}){Text("Отправить ссылку для смены пароля")}
        if(message.isNotBlank())Text(message,color=Teal)
        if(error.isNotBlank())Text(error,color=Color.Red)
        TextButton(onClick={confirmDelete=true}){Text("Удалить аккаунт",color=Color.Red)}
        if(confirmDelete)AlertDialog(onDismissRequest={confirmDelete=false},title={Text("Удалить аккаунт SYNQR?")},text={Text("Будут удалены ваш профиль и связанные персональные данные. Это действие нельзя отменить.")},confirmButton={TextButton(onClick={busy=true;scope.launch{try{Api.deleteAccount(user);onDeleted()}catch(e:Exception){error=e.message?:"Не удалось удалить аккаунт"};busy=false;confirmDelete=false}}){Text("Удалить навсегда",color=Color.Red)}},dismissButton={TextButton(onClick={confirmDelete=false}){Text("Отмена")}})
        Text("История безопасности",fontWeight=FontWeight.Bold,color=Ink,modifier=Modifier.padding(top=16.dp))
        history.forEach{h->SectionCard(h.optString("event"),h.optString("created_at"),Icons.Default.Security){}}
    }
}
