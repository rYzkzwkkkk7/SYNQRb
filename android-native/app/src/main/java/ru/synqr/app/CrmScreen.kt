package ru.synqr.app

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.time.LocalDate

@Composable internal fun CrmScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("CRM · Клиенты",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы открыть CRM.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var businesses by remember{mutableStateOf<List<Biz>>(emptyList())};var selected by remember{mutableStateOf<Biz?>(null)}
        var clients by remember{mutableStateOf<List<JSONObject>>(emptyList())};var client by remember{mutableStateOf<JSONObject?>(null)};var notes by remember{mutableStateOf<List<JSONObject>>(emptyList())};var transactions by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var tab by remember{mutableIntStateOf(0)};var note by remember{mutableStateOf("")};var loyalty by remember{mutableStateOf(false)};var points by remember{mutableStateOf("1")};var loyaltyPoints by remember{mutableStateOf("10")};var loyaltyKind by remember{mutableStateOf("earn")};var loyaltyReason by remember{mutableStateOf("")}
        var offerTitle by remember{mutableStateOf("")};var offerDescription by remember{mutableStateOf("")};var offerValue by remember{mutableStateOf("10")};var offerStart by remember{mutableStateOf(LocalDate.now().toString())};var offerEnd by remember{mutableStateOf(LocalDate.now().plusDays(30).toString())}
        var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
        LaunchedEffect(user.id){runCatching{Api.myBusinesses(user)}.onSuccess{businesses=it;selected=it.firstOrNull()}.onFailure{error=it.message?:"Ошибка"}}
        LaunchedEffect(selected?.id){selected?.let{b->clients=runCatching{Api.businessClients(user,b.id)}.getOrDefault(emptyList());val s=runCatching{Api.loyaltySettings(user,b.id)}.getOrDefault(JSONObject());loyalty=s.optBoolean("enabled");points=s.optString("points_per_100_rub","1");transactions=runCatching{Api.loyaltyTransactions(user,b.id)}.getOrDefault(emptyList())}}
        LaunchedEffect(selected?.id,client?.optString("client_id")){val b=selected;val cl=client;if(b!=null&&cl!=null)notes=runCatching{Api.clientNotes(user,b.id,cl.optString("client_id"))}.getOrDefault(emptyList())}
        if(error.isNotBlank())Text(error,color=Color.Red)
        if(businesses.size>1)businesses.forEach{FilterChip(selected=selected?.id==it.id,onClick={selected=it},label={Text(it.name)})}
        Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){listOf("Клиенты","Лояльность","Предложения").forEachIndexed{i,label->FilterChip(selected=tab==i,onClick={tab=i},label={Text(label,fontSize=11.sp)})}}
        when(tab){
            0->{
                Text("Клиентская база · ${clients.size}",fontWeight=FontWeight.Bold,color=Ink)
                clients.forEach{cl->SectionCard(cl.optString("client_name","Клиент"),"${cl.optString("client_phone")} · ${cl.optString("status")} · ${cl.optString("starts_at")}",Icons.Default.Person){client=cl}}
                client?.let{cl->
                    Text("Заметки: ${cl.optString("client_name")}",fontWeight=FontWeight.Bold,color=Ink)
                    notes.forEach{n->SectionCard(n.optString("note"),n.optString("created_at"),Icons.Default.StickyNote2){}}
                    OutlinedTextField(note,{note=it},label={Text("Новая заметка о клиенте")},modifier=Modifier.fillMaxWidth(),minLines=2)
                    Button(enabled=!busy&&note.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.addClientNote(user,selected!!.id,cl.optString("client_id"),note)}.onSuccess{notes=Api.clientNotes(user,selected!!.id,cl.optString("client_id"));note=""}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Сохранить заметку")}
                }
            }
            1->{
                Text("Программа лояльности",fontWeight=FontWeight.Bold,color=Ink)
                Row(verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){Text("Включить начисление баллов",color=Ink,modifier=Modifier.weight(1f));Switch(checked=loyalty,onCheckedChange={loyalty=it})}
                OutlinedTextField(points,{points=it.filter{ch->ch.isDigit()||ch=='.'||ch==','}},label={Text("Баллов за каждые 100 ₽")},modifier=Modifier.fillMaxWidth())
                Button(enabled=!busy&&points.replace(',','.').toDoubleOrNull()?.let{it in 0.1..1000.0}==true,onClick={busy=true;scope.launch{runCatching{Api.saveLoyaltySettings(user,selected!!.id,loyalty,points.replace(',','.').toDouble())}.onSuccess{error="Настройки лояльности сохранены"}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Сохранить программу")}
                Divider()
                Text("Баланс и операции клиента",fontWeight=FontWeight.Bold,color=Ink)
                clients.forEach{cl->FilterChip(selected=client?.optString("client_id")==cl.optString("client_id"),onClick={client=cl},label={Text(cl.optString("client_name","Клиент"))})}
                if(client!=null){
                    val cid=client!!.optString("client_id")
                    val balance=transactions.filter{it.optString("client_id")==cid}.sumOf{it.optInt("amount_points")}
                    Text("Баланс: $balance баллов",fontSize=22.sp,fontWeight=FontWeight.Black,color=Teal)
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=loyaltyKind=="earn",onClick={loyaltyKind="earn"},label={Text("Начислить")});FilterChip(selected=loyaltyKind=="redeem",onClick={loyaltyKind="redeem"},label={Text("Списать")})}
                    OutlinedTextField(loyaltyPoints,{loyaltyPoints=it.filter(Char::isDigit)},label={Text("Количество баллов")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(loyaltyReason,{loyaltyReason=it},label={Text("Причина операции")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&loyaltyPoints.toIntOrNull()?.let{it>0&&(loyaltyKind=="earn"||it<=balance)}==true,onClick={busy=true;scope.launch{runCatching{Api.addLoyaltyTransaction(user,selected!!.id,cid,loyaltyPoints.toInt(),loyaltyKind,loyaltyReason.ifBlank{if(loyaltyKind=="earn")"Бонус за посещение" else "Списание баллов"})}.onSuccess{transactions=Api.loyaltyTransactions(user,selected!!.id);loyaltyReason="";error=if(loyaltyKind=="earn")"Баллы начислены" else "Баллы списаны"}.onFailure{error=it.message?:"Не удалось провести операцию"};busy=false}},modifier=Modifier.fillMaxWidth()){Text(if(loyaltyKind=="earn")"Начислить баллы" else "Списать баллы")}
                    transactions.filter{it.optString("client_id")==cid}.take(15).forEach{t->SectionCard(if(t.optInt("amount_points")>=0)"Начисление" else "Списание","${t.optString("reason")} · ${t.optInt("amount_points")} баллов · ${t.optString("created_at")}",Icons.Default.Stars){}}
                }else Text("Выберите клиента, чтобы увидеть баланс и провести операцию.",color=Muted)
            }
            2->{
                Text("Персональное предложение клиенту",fontWeight=FontWeight.Bold,color=Ink)
                if(client==null)Text("Сначала выберите клиента на вкладке «Клиенты».",color=Muted)
                else{
                    Text("Клиент: ${client!!.optString("client_name")}",color=Muted)
                    OutlinedTextField(offerTitle,{offerTitle=it},label={Text("Название предложения")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(offerDescription,{offerDescription=it},label={Text("Описание")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(offerValue,{offerValue=it.filter(Char::isDigit)},label={Text("Скидка %")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(offerStart,{offerStart=it},label={Text("Начало (ГГГГ-ММ-ДД)")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(offerEnd,{offerEnd=it},label={Text("Окончание (ГГГГ-ММ-ДД)")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&offerTitle.isNotBlank()&&offerValue.toIntOrNull()?.let{it in 1..100}==true,onClick={busy=true;scope.launch{runCatching{Api.createPersonalOffer(user,selected!!.id,client!!.optString("client_id"),offerTitle,offerDescription,offerValue.toInt(),offerStart,offerEnd)}.onSuccess{error="Персональное предложение создано";offerTitle="";offerDescription=""}.onFailure{error=it.message?:"Не удалось создать предложение"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Создать предложение")}
                }
            }
        }
    }
}
