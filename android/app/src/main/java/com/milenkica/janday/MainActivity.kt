package com.milenkica.janday

import android.os.Bundle
import androidx.activity.EdgeToEdge
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(DayDataPlugin::class.java)
        super.onCreate(savedInstanceState)
        EdgeToEdge.enable(this)
    }
}
