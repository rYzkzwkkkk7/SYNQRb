package ru.synqr.app

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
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

@Composable internal fun LoyaltyScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Моя лояльность",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы просматривать бонусы и предложения.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var transactions by remember{mutableStateOf<List<JSONObject>>(emptyList())};var offers by remember{mutableStateOf<List<JSONObject>>(emptyList())};var error by remember{mutableStateOf("")};var loading by remember{mutableStateOf(true)}
        LaunchedEffect(user.id){runCatching{transactions=Api.clientLoyaltyTransactions(user);offers=Api.clientOffers(user)}.onFailure{error=it.message?:"Не удалось загрузить лояльность"};loading=false}
        val balance=transactions.sumOf{it.optInt("amount_points")}
        Surface(color=Blue,shape=RoundedCornerShape(22.dp),modifier=Modifier.fillMaxWidth()){
            Column(Modifier.padding(20.dp)){Text("Общий бонусный баланс",color=Color.White.copy(.8f));Text("$balance баллов",fontSize=32.sp,fontWeight=FontWeight.Black,color=Color.White);Text("Баллы не являются деньгами и используются по правилам конкретного бизнеса.",fontSize=11.sp,color=Color.White.copy(.8f))}
        }
        if(loading)CircularProgressIndicator()
        if(error.isNotBlank())Text(error,color=Color.Red)
        Text("Персональные предложения",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
        if(offers.isEmpty()&&!loading)Text("Активных персональных предложений пока нет.",color=Muted)
        offers.forEach{o->
            SectionCard(o.optString("title"),"${o.optJSONObject("businesses")?.optString("name").orEmpty()} · ${o.optString("description")}",Icons.Default.LocalOffer){}
            Text(when(o.optString("kind")){"percent"->"Скидка ${o.optInt("value")}%";"fixed"->"Скидка ${o.optInt("value")} ₽";else->"Специальное предложение"}+" · до ${o.optString("ends_on")}",color=Teal,fontWeight=FontWeight.Bold)
            if(o.optString("code").isNotBlank())Text("Промокод: ${o.optString("code")}",color=Blue)
        }
        Text("История баллов",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink,modifier=Modifier.padding(top=16.dp))
        if(transactions.isEmpty()&&!loading)Text("Операций пока нет.",color=Muted)
        transactions.forEach{t->SectionCard(t.optString("reason"),"${t.optJSONObject("businesses")?.optString("name").orEmpty()} · ${t.optInt("amount_points")} баллов · ${t.optString("created_at")}",Icons.Default.Stars){}}
    }
}
