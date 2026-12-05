package ru.synqr.app

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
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

@Composable internal fun SyncoreScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("SYNCORE",fontSize=28.sp,fontWeight=FontWeight.Black,color=Ink);Text("Операционная система бизнеса",color=Muted)
    if(user==null){Text("Войдите, чтобы открыть SYNCORE.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var businesses by remember{mutableStateOf<List<Biz>>(emptyList())};var selected by remember{mutableStateOf<Biz?>(null)}
        var tasks by remember{mutableStateOf<List<JSONObject>>(emptyList())};var bookings by remember{mutableStateOf<List<JSONObject>>(emptyList())};var finance by remember{mutableStateOf<List<JSONObject>>(emptyList())};var inventory by remember{mutableStateOf<List<JSONObject>>(emptyList())};var employees by remember{mutableStateOf<List<JSONObject>>(emptyList())};var shifts by remember{mutableStateOf<List<JSONObject>>(emptyList())};var budgets by remember{mutableStateOf<List<JSONObject>>(emptyList())};var debts by remember{mutableStateOf<List<JSONObject>>(emptyList())};var payrollPeriods by remember{mutableStateOf<List<JSONObject>>(emptyList())};var payrollItems by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var tab by remember{mutableIntStateOf(0)};var aiQuestion by remember{mutableStateOf("")};var aiAnswer by remember{mutableStateOf("")};var loading by remember{mutableStateOf(true)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")}
        var taskTitle by remember{mutableStateOf("")};var taskDesc by remember{mutableStateOf("")}
        var financeKind by remember{mutableStateOf("income")};var financeCategory by remember{mutableStateOf("Продажи")};var financeAmount by remember{mutableStateOf("")};var financeDesc by remember{mutableStateOf("")}
        var itemName by remember{mutableStateOf("")};var itemUnit by remember{mutableStateOf("шт.")};var itemQty by remember{mutableStateOf("0")};var itemMin by remember{mutableStateOf("0")};var itemCost by remember{mutableStateOf("0")}
        var employeeName by remember{mutableStateOf("")};var shiftDate by remember{mutableStateOf(java.time.LocalDate.now().toString())};var budgetKind by remember{mutableStateOf("expense")};var budgetCategory by remember{mutableStateOf("Операционные расходы")};var budgetAmount by remember{mutableStateOf("")};var budgetStart by remember{mutableStateOf(java.time.LocalDate.now().toString())};var budgetEnd by remember{mutableStateOf(java.time.LocalDate.now().plusDays(30).toString())};var debtDirection by remember{mutableStateOf("payable")};var debtCounterparty by remember{mutableStateOf("")};var debtAmount by remember{mutableStateOf("")};var debtDue by remember{mutableStateOf(java.time.LocalDate.now().plusDays(30).toString())};var payrollTitle by remember{mutableStateOf("Расчёт зарплаты")};var payrollStart by remember{mutableStateOf(java.time.LocalDate.now().withDayOfMonth(1).toString())};var payrollEnd by remember{mutableStateOf(java.time.LocalDate.now().toString())};var selectedPeriodId by remember{mutableStateOf("")};var payrollEmployeeId by remember{mutableStateOf("")};var payrollBase by remember{mutableStateOf("0")};var payrollCommission by remember{mutableStateOf("0")};var payrollBonus by remember{mutableStateOf("0")};var payrollDeduction by remember{mutableStateOf("0")};var openTime by remember{mutableStateOf("09:00")};var closeTime by remember{mutableStateOf("18:00")};var days by remember{mutableStateOf(setOf(1,2,3,4,5,6))}
        val scope= rememberCoroutineScope()
        LaunchedEffect(user.id){runCatching{Api.myBusinesses(user)}.onSuccess{businesses=it;selected=it.firstOrNull()}.onFailure{error=it.message?:"Ошибка"};loading=false}
        LaunchedEffect(selected?.id){val b=selected;if(b!=null){
            tasks=runCatching{Api.syncoreRows(user,b.id,"syncore_tasks")}.getOrDefault(emptyList())\n            bookings=runCatching{Api.ownerBookings(user,b.id)}.getOrDefault(emptyList())
            finance=runCatching{Api.syncoreRows(user,b.id,"syncore_finance_entries")}.getOrDefault(emptyList())
            inventory=runCatching{Api.syncoreRows(user,b.id,"syncore_inventory_items")}.getOrDefault(emptyList())
            employees=runCatching{Api.syncoreRows(user,b.id,"employees")}.getOrDefault(emptyList());shifts=runCatching{Api.syncoreRows(user,b.id,"syncore_shift_days")}.getOrDefault(emptyList());budgets=runCatching{Api.syncoreRows(user,b.id,"syncore_budgets")}.getOrDefault(emptyList());debts=runCatching{Api.syncoreRows(user,b.id,"syncore_debts")}.getOrDefault(emptyList());payrollPeriods=runCatching{Api.syncoreRows(user,b.id,"syncore_payroll_periods")}.getOrDefault(emptyList());payrollItems=runCatching{Api.syncoreRows(user,b.id,"syncore_payroll_items")}.getOrDefault(emptyList());selectedPeriodId=payrollPeriods.firstOrNull()?.optString("id")?:""
            openTime="09:00";closeTime="18:00"
        }}
        if(loading)CircularProgressIndicator()
        if(error.isNotBlank())Text(error,color=Color.Red)
        if(businesses.isEmpty()&&!loading)Text("Для SYNCORE нужна карточка бизнеса.",color=Muted)
        if(businesses.size>1)businesses.forEach{FilterChip(selected=selected?.id==it.id,onClick={selected=it},label={Text(it.name)})}
        selected?.let{b->
            Text(b.name,fontSize=20.sp,fontWeight=FontWeight.Bold,color=Ink)
            Row(horizontalArrangement=Arrangement.spacedBy(5.dp)){
                listOf("Обзор","Команда","Часы","Финансы","Склад","Задачи","Смены","Зарплата","Бюджет","Долги","AI-анализ").forEachIndexed{i,label->FilterChip(selected=tab==i,onClick={tab=i},label={Text(label,fontSize=11.sp)})}
            }
            when(tab){
                0->{
                    val income=finance.filter{it.optString("kind")=="income"}.sumOf{it.optDouble("amount")}
                    val expense=finance.filter{it.optString("kind")!="income"}.sumOf{it.optDouble("amount")}
                    SectionCard("Команда","Активных сотрудников: ${employees.count{it.optBoolean("is_active",true)}}",Icons.Default.Groups){}
                    SectionCard("Задачи","Всего: ${tasks.size} · выполнено: ${tasks.count{it.optString("status")=="done"}}",Icons.Default.TaskAlt){tab=5}
                    SectionCard("Доходы","${income.toLong()} ₽",Icons.Default.TrendingUp){}
                    SectionCard("Расходы","${expense.toLong()} ₽ · баланс ${(income-expense).toLong()} ₽",Icons.Default.AccountBalanceWallet){tab=3}
                    SectionCard("Склад","Позиции: ${inventory.size}",Icons.Default.Inventory2){tab=4}
                }
                1->{
                    Text("Команда",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    employees.forEach{e->SectionCard(e.optString("name","Сотрудник"),if(e.optBoolean("is_active",true))"Активен" else "Неактивен",Icons.Default.Person){}}
                    OutlinedTextField(employeeName,{employeeName=it},label={Text("Имя сотрудника")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&employeeName.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.syncoreAddEmployee(user,b.id,employeeName)}.onSuccess{employees=Api.syncoreRows(user,b.id,"employees");employeeName=""}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Добавить сотрудника")}
                }
                2->{
                    Text("Рабочее расписание",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    OutlinedTextField(openTime,{openTime=it},label={Text("Открытие (ЧЧ:ММ)")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(closeTime,{closeTime=it},label={Text("Закрытие (ЧЧ:ММ)")},modifier=Modifier.fillMaxWidth())
                    Row(horizontalArrangement=Arrangement.spacedBy(4.dp)){listOf("Пн","Вт","Ср","Чт","Пт","Сб","Вс").forEachIndexed{i,d->FilterChip(selected=days.contains(i+1),onClick={days=if(days.contains(i+1))days-(i+1) else days+(i+1)},label={Text(d)})}}
                    Button(enabled=!busy&&days.isNotEmpty(),onClick={busy=true;scope.launch{runCatching{Api.syncoreUpdateSchedule(user,b.id,days.toList(),openTime,closeTime)}.onSuccess{error="Расписание сохранено"}.onFailure{error=it.message?:"Не удалось сохранить"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Сохранить расписание")}
                }
                3->{
                    Text("Финансы",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=financeKind=="income",onClick={financeKind="income"},label={Text("Доход")});FilterChip(selected=financeKind=="expense",onClick={financeKind="expense"},label={Text("Расход")})}
                    OutlinedTextField(financeCategory,{financeCategory=it},label={Text("Категория")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(financeAmount,{financeAmount=it.filter{ch->ch.isDigit()||ch=='.'||ch==','}},label={Text("Сумма ₽")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(financeDesc,{financeDesc=it},label={Text("Описание")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&financeAmount.replace(',','.').toDoubleOrNull()?.let{it>0}==true,onClick={busy=true;scope.launch{runCatching{Api.syncoreAddFinance(user,b.id,financeKind,financeCategory,financeAmount.replace(',','.').toDouble(),financeDesc)}.onSuccess{finance=Api.syncoreRows(user,b.id,"syncore_finance_entries");financeAmount="";financeDesc=""}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Добавить операцию")}
                    finance.forEach{e->SectionCard(e.optString("category"),"${e.optString("occurred_on")} · ${e.optDouble("amount")} ₽ · ${e.optString("kind")}",Icons.Default.ReceiptLong){}}
                }
                4->{
                    Text("Склад",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    OutlinedTextField(itemName,{itemName=it},label={Text("Наименование")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(itemUnit,{itemUnit=it},label={Text("Единица (шт., л, кг)")},modifier=Modifier.fillMaxWidth())
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){OutlinedTextField(itemQty,{itemQty=it},label={Text("Остаток")},modifier=Modifier.weight(1f));OutlinedTextField(itemMin,{itemMin=it},label={Text("Мин.")},modifier=Modifier.weight(1f))}
                    OutlinedTextField(itemCost,{itemCost=it},label={Text("Себестоимость единицы")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&itemName.isNotBlank()&&itemQty.toDoubleOrNull()!=null,onClick={busy=true;scope.launch{runCatching{Api.syncoreAddInventory(user,b.id,itemName,itemUnit,itemQty.toDouble(),itemMin.toDoubleOrNull()?:0.0,itemCost.toDoubleOrNull()?:0.0)}.onSuccess{inventory=Api.syncoreRows(user,b.id,"syncore_inventory_items");itemName=""}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Добавить позицию")}
                    inventory.forEach{i->SectionCard(i.optString("name"),"${i.optDouble("quantity")} ${i.optString("unit")} · минимум ${i.optDouble("min_quantity")}",Icons.Default.Inventory2){}}
                }
                5->{
                    Text("Задачи",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    OutlinedTextField(taskTitle,{taskTitle=it},label={Text("Название задачи")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(taskDesc,{taskDesc=it},label={Text("Описание")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&taskTitle.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.syncoreAddTask(user,b.id,taskTitle,taskDesc,"normal")}.onSuccess{tasks=Api.syncoreRows(user,b.id,"syncore_tasks");taskTitle="";taskDesc=""}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Создать задачу")}
                    tasks.forEach{t->SectionCard(t.optString("title"),"${t.optString("status")} · ${t.optString("priority")}",Icons.Default.TaskAlt){}
                        if(t.optString("status")!="done")TextButton(onClick={scope.launch{runCatching{Api.syncoreCompleteTask(user,t.optString("id"))}.onSuccess{tasks=Api.syncoreRows(user,b.id,"syncore_tasks")}.onFailure{error=it.message?:"Ошибка"}}}){Text("Завершить задачу")}
                    }
                }
                6->{
                    Text("Учёт смен",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    OutlinedTextField(shiftDate,{shiftDate=it},label={Text("Дата (ГГГГ-ММ-ДД)")},modifier=Modifier.fillMaxWidth())
                    employees.forEach{emp->
                        val empId=emp.optString("id");val current=shifts.firstOrNull{it.optString("employee_id")==empId&&it.optString("shift_date")==shiftDate}?.optString("status")?:""
                        Text(emp.optString("name"),fontWeight=FontWeight.SemiBold,color=Ink)
                        Row(horizontalArrangement=Arrangement.spacedBy(4.dp)){
                            listOf("paid" to "Смена", "unpaid" to "Выходной", "absent" to "Отсутствовал").forEach{(status,label)->
                                FilterChip(selected=current==status,onClick={scope.launch{runCatching{Api.syncoreSetShift(user,b.id,empId,shiftDate,status)}.onSuccess{shifts=Api.syncoreRows(user,b.id,"syncore_shift_days")}.onFailure{error=it.message?:"Ошибка"}}},label={Text(label,fontSize=10.sp)})
                            }
                        }
                    }
                    if(employees.isEmpty())Text("Добавьте сотрудников во вкладке «Команда».",color=Muted)
                }
                7->{
                    Text("Расчёт зарплаты",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    OutlinedTextField(payrollTitle,{payrollTitle=it},label={Text("Название периода")},modifier=Modifier.fillMaxWidth())
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){OutlinedTextField(payrollStart,{payrollStart=it},label={Text("С")},modifier=Modifier.weight(1f));OutlinedTextField(payrollEnd,{payrollEnd=it},label={Text("По")},modifier=Modifier.weight(1f))}
                    Button(enabled=!busy&&payrollTitle.isNotBlank(),onClick={busy=true;scope.launch{try{selectedPeriodId=Api.syncoreCreatePayrollPeriod(user,b.id,payrollTitle,payrollStart,payrollEnd);payrollPeriods=Api.syncoreRows(user,b.id,"syncore_payroll_periods");payrollItems=Api.syncoreRows(user,b.id,"syncore_payroll_items");error="Расчётный период создан"}catch(e:Exception){error=e.message?:"Ошибка создания периода"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Создать период")}
                    payrollPeriods.forEach{p->FilterChip(selected=selectedPeriodId==p.optString("id"),onClick={selectedPeriodId=p.optString("id")},label={Text(p.optString("title"))})}
                    if(selectedPeriodId.isNotBlank()){
                        Text("Начисление сотруднику",fontWeight=FontWeight.Bold,color=Ink)
                        employees.forEach{e->FilterChip(selected=payrollEmployeeId==e.optString("id"),onClick={payrollEmployeeId=e.optString("id")},label={Text(e.optString("name"))})}
                        OutlinedTextField(payrollBase,{payrollBase=it.filter{ch->ch.isDigit()||ch=='.'}},label={Text("Оклад")},modifier=Modifier.fillMaxWidth())
                        OutlinedTextField(payrollCommission,{payrollCommission=it.filter{ch->ch.isDigit()||ch=='.'}},label={Text("Комиссия")},modifier=Modifier.fillMaxWidth())
                        OutlinedTextField(payrollBonus,{payrollBonus=it.filter{ch->ch.isDigit()||ch=='.'}},label={Text("Премия")},modifier=Modifier.fillMaxWidth())
                        OutlinedTextField(payrollDeduction,{payrollDeduction=it.filter{ch->ch.isDigit()||ch=='.'}},label={Text("Удержание")},modifier=Modifier.fillMaxWidth())
                        Button(enabled=!busy&&payrollEmployeeId.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.syncoreAddPayrollItem(user,b.id,selectedPeriodId,payrollEmployeeId,payrollBase.toDoubleOrNull()?:0.0,payrollCommission.toDoubleOrNull()?:0.0,payrollBonus.toDoubleOrNull()?:0.0,payrollDeduction.toDoubleOrNull()?:0.0)}.onSuccess{payrollItems=Api.syncoreRows(user,b.id,"syncore_payroll_items")}.onFailure{error=it.message?:"Ошибка начисления"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Добавить начисление")}
                    }
                    payrollItems.filter{it.optString("period_id")==selectedPeriodId}.forEach{p->SectionCard("Начисление", "Итого: ${p.optDouble("calculated_amount")} ₽",Icons.Default.Payments){}}
                }
                8->{
                    Text("Бюджетирование",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=budgetKind=="income",onClick={budgetKind="income"},label={Text("План доходов")});FilterChip(selected=budgetKind=="expense",onClick={budgetKind="expense"},label={Text("План расходов")})}
                    OutlinedTextField(budgetCategory,{budgetCategory=it},label={Text("Категория")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(budgetAmount,{budgetAmount=it.filter{ch->ch.isDigit()||ch=='.'}},label={Text("Плановая сумма ₽")},modifier=Modifier.fillMaxWidth())
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){OutlinedTextField(budgetStart,{budgetStart=it},label={Text("С")},modifier=Modifier.weight(1f));OutlinedTextField(budgetEnd,{budgetEnd=it},label={Text("По")},modifier=Modifier.weight(1f))}
                    Button(enabled=!busy&&budgetAmount.toDoubleOrNull()?.let{it>0}==true,onClick={busy=true;scope.launch{runCatching{Api.syncoreAddBudget(user,b.id,budgetKind,budgetCategory,budgetAmount.toDouble(),budgetStart,budgetEnd,"")}.onSuccess{budgets=Api.syncoreRows(user,b.id,"syncore_budgets");budgetAmount=""}.onFailure{error=it.message?:"Ошибка бюджета"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Добавить бюджет")}
                    budgets.forEach{p->SectionCard(p.optString("category"),"${p.optString("kind")} · ${p.optDouble("planned_amount")} ₽ · ${p.optString("starts_on")}—${p.optString("ends_on")}",Icons.Default.PieChart){}}
                }
                10->{
                    val done=bookings.filter{it.optString("status")=="done"}
                    val cancelled=bookings.count{it.optString("status") in listOf("cancelled","rejected")}
                    val noShows=bookings.count{it.optString("status") in listOf("noshow","no_show")}
                    val revenue=done.sumOf{it.optDouble("price_rub")}
                    val unique=done.map{it.optString("client_id")}.filter{it.isNotBlank()}.distinct().size
                    val repeat=done.groupBy{it.optString("client_id")}.count{it.key.isNotBlank()&&it.value.size>1}
                    val top=done.groupBy{it.optString("svc_name","Услуга")}.maxByOrNull{it.value.size}
                    Text("SYNQR AI · анализ реальных данных",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    Text("Записей: ${bookings.size} · завершено: ${done.size}",color=Muted)
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        Surface(color=Color(0xFFEAF1FF),shape=RoundedCornerShape(14.dp),modifier=Modifier.weight(1f)){Column(Modifier.padding(12.dp)){Text("Завершение",color=Muted,fontSize=11.sp);Text("${if(bookings.isEmpty())"—" else "${done.size*100/bookings.size}%"}",fontWeight=FontWeight.Black,color=Blue,fontSize=23.sp)}}
                        Surface(color=Color(0xFFE8FAF7),shape=RoundedCornerShape(14.dp),modifier=Modifier.weight(1f)){Column(Modifier.padding(12.dp)){Text("Стоимость услуг",color=Muted,fontSize=11.sp);Text("${revenue.toLong()} ₽",fontWeight=FontWeight.Black,color=Teal,fontSize=23.sp)}}
                    }
                    Text("Отмены: $cancelled · неявки: $noShows · уникальные клиенты: $unique · повторные: $repeat",color=Muted)
                    if(top!=null)SectionCard("Самая востребованная услуга", "${top.key} · ${top.value.size} завершённых посещений",Icons.Default.TrendingUp){}
                    Text("Выводы по данным",fontWeight=FontWeight.Bold,color=Ink)
                    if(bookings.isEmpty())Text("Пока нет записей для анализа.",color=Muted)
                    else{
                        if(cancelled*100/bookings.size>=15)Text("• Высокая доля отмен. Проверьте причины отмен и подтверждение записи.",color=Color(0xFFB45309))
                        if(noShows*100/bookings.size>=8)Text("• Есть неявки. Включите напоминания и подтверждение визита.",color=Color(0xFFB45309))
                        if(unique>=5&&repeat*100/unique<25)Text("• Низкая повторяемость. Попробуйте персональные предложения постоянным клиентам.",color=Color(0xFFB45309))
                        if(cancelled*100/bookings.size<15&&noShows*100/bookings.size<8)Text("• Критичных сигналов по отменам и неявкам не обнаружено.",color=Teal)
                    }
                    Text("Спросить SYNQR AI",fontWeight=FontWeight.Bold,color=Ink)
                    Row(horizontalArrangement=Arrangement.spacedBy(5.dp)){listOf("Что популярно?","Как снизить отмены?","Что с доходами?").forEach{q->FilterChip(selected=false,onClick={aiQuestion=q;aiAnswer=""},label={Text(q,fontSize=10.sp)})}}
                    OutlinedTextField(aiQuestion,{aiQuestion=it.take(250)},label={Text("Ваш вопрос о бизнесе")},modifier=Modifier.fillMaxWidth(),minLines=2)
                    Button(enabled=aiQuestion.isNotBlank(),onClick={
                        val q=aiQuestion.lowercase()
                        aiAnswer=when{
                            q.contains("популяр")||q.contains("услуг")->if(top==null)"За выбранный период нет завершённых услуг." else "Самая востребованная услуга — ${top.key}: ${top.value.size} завершённых посещений."
                            q.contains("отмен")||q.contains("неяв")->"Отменено или отклонено: $cancelled. Неявок: $noShows. Проверьте подтверждения и напоминания."
                            q.contains("доход")||q.contains("финанс")->"Стоимость завершённых услуг по ценам записей: ${revenue.toLong()} ₽. Это не подтверждение фактической оплаты."
                            q.contains("клиент")||q.contains("повтор")->"Уникальных клиентов: $unique. Повторно обращались: $repeat."
                            else->"Зафиксировано ${bookings.size} записей, ${done.size} завершённых, отмен: $cancelled, неявок: $noShows. Уточните вопрос о спросе, отменах, клиентах или доходах."
                        }
                    },modifier=Modifier.fillMaxWidth()){Text("Получить ответ")}
                    if(aiAnswer.isNotBlank())Surface(color=Color(0xFFEAF1FF),shape=RoundedCornerShape(14.dp),modifier=Modifier.fillMaxWidth()){Text(aiAnswer,Modifier.padding(14.dp),color=Ink)}
                    Text("Анализ строится по записям SYNQR и не заменяет бухгалтерский учёт.",fontSize=11.sp,color=Muted)
                }
                9->{
                    Text("Дебиторская и кредиторская задолженность",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=debtDirection=="receivable",onClick={debtDirection="receivable"},label={Text("Мне должны")});FilterChip(selected=debtDirection=="payable",onClick={debtDirection="payable"},label={Text("Я должен")})}
                    OutlinedTextField(debtCounterparty,{debtCounterparty=it},label={Text("Контрагент")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(debtAmount,{debtAmount=it.filter{ch->ch.isDigit()||ch=='.'}},label={Text("Сумма ₽")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(debtDue,{debtDue=it},label={Text("Срок оплаты (ГГГГ-ММ-ДД)")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&debtCounterparty.isNotBlank()&&debtAmount.toDoubleOrNull()?.let{it>0}==true,onClick={busy=true;scope.launch{runCatching{Api.syncoreAddDebt(user,b.id,debtDirection,debtCounterparty,debtAmount.toDouble(),debtDue,"")}.onSuccess{debts=Api.syncoreRows(user,b.id,"syncore_debts");debtAmount="";debtCounterparty=""}.onFailure{error=it.message?:"Ошибка задолженности"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Добавить задолженность")}
                    debts.forEach{d->SectionCard(d.optString("counterparty"),"${d.optString("direction")} · ${d.optDouble("amount")} ₽ · ${d.optString("status")}",Icons.Default.AccountBalance){}}
                }
            }
        }
    }
}
