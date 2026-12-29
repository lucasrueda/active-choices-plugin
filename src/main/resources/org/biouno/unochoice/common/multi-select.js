(function () {
    function start() {
        document.querySelectorAll(".multi-select-data-holder:not([data-ac-initialized])").forEach((dataHolder) => {
            dataHolder.dataset.acInitialized = "true";
            const { visibleItemCount, multiSelectId } = dataHolder.dataset;
            const select = document.getElementById(multiSelectId);
            if (select) {
                select.size = visibleItemCount;
            }
        });
    }
    // In the Build with Parameters dialog DOMContentLoaded has already fired (#1054).
    if (document.readyState === "loading") {
        window.addEventListener("DOMContentLoaded", start);
    } else {
        start();
    }
})();
