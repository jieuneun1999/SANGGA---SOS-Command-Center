package resqcity.verification;

import com.android.uiautomator.core.Configurator;
import com.android.uiautomator.testrunner.UiAutomatorTestCase;

public class ResQCityUiDump extends UiAutomatorTestCase {
    public void testDump() {
        Configurator.getInstance().setWaitForIdleTimeout(0);

        String output = getParams().getString("output");
        assertTrue(
                "output must be an allowlisted UXP-02 UI XML basename",
                output != null && output.matches("uxp02-[a-z0-9-]+-ui\\.xml"));
        assertEquals(
                "the foreground package must be Expo Go",
                "host.exp.exponent",
                getUiDevice().getCurrentPackageName());

        getUiDevice().dumpWindowHierarchy(output);
    }
}
