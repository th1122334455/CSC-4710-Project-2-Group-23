// The ten dashboard reports for Anna.
// Each report has: a title, a short description, the SQL, and the table columns to display.
// routes/reports.js runs the SQL; the dashboard page builds its tables from `columns`.
//
// The SQL is deliberately simple: SELECT ... FROM (several tables) WHERE (conditions that link
// the tables and filter), plus GROUP BY / HAVING for the totals and a few NOT IN subqueries.
//
// Status values these queries rely on (they are what the website stores):
//   ProjectOrder.status : 'scheduled', 'in progress', 'completed', 'canceled'
//   Quote.status        : 'pending', 'countered', 'accepted', 'rejected', 'canceled'
//   Bill.status         : 'unpaid', 'disputed', 'paid', 'superseded'
//     - a bill is UNPAID while its status is 'unpaid' or 'disputed'
//     - 'superseded' bills were replaced by a revised bill, so they are never counted

const REPORTS = {

    'best-customers': {
        title: '1. Best customers',
        description: 'Clients ranked by the total amount paid on completed and paid flooring projects.',
        explain: 'Links each client to their orders, the bills of those orders and the payments on those bills. ' +
                 'Only completed orders are kept, so every row is a completed and paid project. ' +
                 'GROUP BY adds up the payments per client and counts their projects, and ORDER BY puts the biggest spender first.',
        columns: [
            { key: 'clientID', label: 'Client #', type: 'text' },
            { key: 'firstname', label: 'First name', type: 'text' },
            { key: 'lastname', label: 'Last name', type: 'text' },
            { key: 'completed_projects', label: 'Completed projects', type: 'text' },
            { key: 'total_paid', label: 'Total paid', type: 'money' }
        ],
        sql: `SELECT c.clientID, c.firstname, c.lastname,
       COUNT(DISTINCT o.orderID) AS completed_projects,
       SUM(p.amount) AS total_paid
FROM Client c, ProjectOrder o, Bill b, Payment p
WHERE o.clientID = c.clientID
  AND b.orderID = o.orderID
  AND p.billID = b.billID
  AND o.status = 'completed'
GROUP BY c.clientID, c.firstname, c.lastname
ORDER BY total_paid DESC`
    },

    'window-shoppers': {
        title: '2. Window shoppers',
        description: 'Clients with 3 or more flooring requests who have never accepted a quote.',
        explain: 'Counts the requests of each client and keeps clients with at least 3 (HAVING). ' +
                 'The NOT IN subquery lists every client who has at least one accepted quote, and those clients are left out.',
        columns: [
            { key: 'clientID', label: 'Client #', type: 'text' },
            { key: 'firstname', label: 'First name', type: 'text' },
            { key: 'lastname', label: 'Last name', type: 'text' },
            { key: 'email', label: 'Email', type: 'text' },
            { key: 'requests_submitted', label: 'Requests submitted', type: 'text' }
        ],
        sql: `SELECT c.clientID, c.firstname, c.lastname, c.email,
       COUNT(pr.requestID) AS requests_submitted
FROM Client c, Project pr
WHERE pr.clientID = c.clientID
  AND c.clientID NOT IN (SELECT pr2.clientID
                         FROM Project pr2, Quote q
                         WHERE q.requestID = pr2.requestID
                           AND q.status = 'accepted')
GROUP BY c.clientID, c.firstname, c.lastname, c.email
HAVING COUNT(pr.requestID) >= 3
ORDER BY requests_submitted DESC`
    },

    'monthly-sales': {
        title: "3. This month's flooring sales",
        description: 'Accepted quotes in a chosen month and year.',
        explain: 'Accepting a quote creates the order, so the order\'s creation date is the date the quote was accepted. ' +
                 'The two ? are the year and the month typed on the page. The tables are linked from the order to its quote, ' +
                 'then to the request (the flooring project) and the client.',
        needsMonth: true,
        columns: [
            { key: 'orderID', label: 'Order #', type: 'text' },
            { key: 'firstname', label: 'First name', type: 'text' },
            { key: 'lastname', label: 'Last name', type: 'text' },
            { key: 'requestID', label: 'Request #', type: 'text' },
            { key: 'address', label: 'Project address', type: 'text' },
            { key: 'accepted_date', label: 'Accepted', type: 'datetime' },
            { key: 'quoted_amount', label: 'Quoted amount', type: 'money' },
            { key: 'scheduled_installation', label: 'Scheduled installation', type: 'date' }
        ],
        sql: `SELECT o.orderID, c.firstname, c.lastname, pr.requestID, pr.address,
       o.createddate AS accepted_date,
       q.totalprice AS quoted_amount,
       o.scheduledtime AS scheduled_installation
FROM ProjectOrder o, Quote q, Project pr, Client c
WHERE q.quoteID = o.quoteID
  AND pr.requestID = q.requestID
  AND c.clientID = o.clientID
  AND q.status = 'accepted'
  AND YEAR(o.createddate) = ?
  AND MONTH(o.createddate) = ?
ORDER BY o.createddate`
    },

    'inactive-clients': {
        title: '4. Registered but inactive clients',
        description: 'Clients who registered but never submitted a flooring request.',
        explain: 'The NOT IN subquery lists every client who appears on at least one request. ' +
                 'Clients that are not in that list have never submitted a request.',
        columns: [
            { key: 'clientID', label: 'Client #', type: 'text' },
            { key: 'firstname', label: 'First name', type: 'text' },
            { key: 'lastname', label: 'Last name', type: 'text' },
            { key: 'email', label: 'Email', type: 'text' },
            { key: 'phonenumber', label: 'Phone', type: 'text' }
        ],
        sql: `SELECT c.clientID, c.firstname, c.lastname, c.email, c.phonenumber
FROM Client c
WHERE c.clientID NOT IN (SELECT pr.clientID FROM Project pr)
ORDER BY c.clientID`
    },

    'largest-project': {
        title: '5. Largest flooring project',
        description: 'The completed project(s) with the largest total square footage.',
        explain: 'The area of a project is Project.totalarea, the sum of its rooms. Only completed orders are considered. ' +
                 'The subquery finds the biggest area among completed projects, and the outer WHERE keeps every project with exactly that area, ' +
                 'so ties are all shown. The price shown is the agreed order price.',
        columns: [
            { key: 'firstname', label: 'First name', type: 'text' },
            { key: 'lastname', label: 'Last name', type: 'text' },
            { key: 'requestID', label: 'Request #', type: 'text' },
            { key: 'orderID', label: 'Order #', type: 'text' },
            { key: 'total_sqft', label: 'Total sq ft', type: 'decimal' },
            { key: 'completiondate', label: 'Completed', type: 'date' },
            { key: 'total_price', label: 'Total price', type: 'money' }
        ],
        sql: `SELECT c.firstname, c.lastname, pr.requestID, o.orderID,
       pr.totalarea AS total_sqft,
       o.completiondate,
       o.price AS total_price
FROM ProjectOrder o, Quote q, Project pr, Client c
WHERE q.quoteID = o.quoteID
  AND pr.requestID = q.requestID
  AND c.clientID = o.clientID
  AND o.status = 'completed'
  AND pr.totalarea = (SELECT MAX(pr2.totalarea)
                      FROM ProjectOrder o2, Quote q2, Project pr2
                      WHERE q2.quoteID = o2.quoteID
                        AND pr2.requestID = q2.requestID
                        AND o2.status = 'completed')`
    },

    'popular-materials': {
        title: '6. Most popular flooring materials',
        description: 'Square feet actually installed per product, largest first. Products never installed show 0.',
        explain: 'The query goes through every product, so products that were never installed still appear. ' +
                 'For each one, the subquery adds up the actual quantity used on completed orders, and COALESCE turns "nothing found" into 0.',
        columns: [
            { key: 'productID', label: 'Product #', type: 'text' },
            { key: 'name', label: 'Product', type: 'text' },
            { key: 'type', label: 'Type', type: 'text' },
            { key: 'brand', label: 'Brand', type: 'text' },
            { key: 'total_installed', label: 'Installed (sq ft)', type: 'decimal' }
        ],
        sql: `SELECT p.productID, p.name, p.type, p.brand,
       (SELECT COALESCE(SUM(oi.actualamount), 0)
        FROM OrderItem oi, ProjectOrder o
        WHERE oi.productID = p.productID
          AND o.orderID = oi.orderID
          AND o.status = 'completed') AS total_installed
FROM Product p
ORDER BY total_installed DESC`
    },

    'material-cost-analysis': {
        title: '7. Material cost analysis',
        description: 'Completed projects where the material used was at least 10% more than estimated.',
        explain: 'Each order item holds the estimated and actual quantity of a product in a room, so the quantities are added up per order and product. ' +
                 'HAVING keeps those where actual >= 1.10 x estimated. The extra cost is the extra quantity times the price per square foot ' +
                 'that was quoted for that room (taken from the quote\'s material line).',
        columns: [
            { key: 'firstname', label: 'First name', type: 'text' },
            { key: 'lastname', label: 'Last name', type: 'text' },
            { key: 'orderID', label: 'Order #', type: 'text' },
            { key: 'product', label: 'Product', type: 'text' },
            { key: 'estimated_qty', label: 'Estimated (sq ft)', type: 'decimal' },
            { key: 'actual_qty', label: 'Actual (sq ft)', type: 'decimal' },
            { key: 'percent_difference', label: 'Difference', type: 'percent' },
            { key: 'additional_material_cost', label: 'Additional material cost', type: 'money' }
        ],
        sql: `SELECT c.firstname, c.lastname, o.orderID, p.name AS product,
       SUM(oi.amount) AS estimated_qty,
       SUM(oi.actualamount) AS actual_qty,
       ROUND((SUM(oi.actualamount) - SUM(oi.amount)) / SUM(oi.amount) * 100, 2) AS percent_difference,
       ROUND(SUM((oi.actualamount - oi.amount) * qi.unitprice), 2) AS additional_material_cost
FROM OrderItem oi, ProjectOrder o, Client c, Product p, QuoteItem qi
WHERE oi.orderID = o.orderID
  AND c.clientID = o.clientID
  AND p.productID = oi.productID
  AND qi.quoteID = o.quoteID
  AND qi.roomNo = oi.roomNo
  AND qi.productID = oi.productID
  AND qi.itemtype = 'material'
  AND o.status = 'completed'
GROUP BY c.clientID, c.firstname, c.lastname, o.orderID, p.productID, p.name
HAVING SUM(oi.actualamount) >= 1.10 * SUM(oi.amount)
ORDER BY percent_difference DESC`
    },

    'overdue-bills': {
        title: '8. Overdue bills',
        description: 'Unpaid bills outstanding for more than 7 days.',
        explain: 'A bill is unpaid while its status is unpaid or disputed. Replaced (superseded) and paid bills are not listed. ' +
                 'DATEDIFF counts the calendar days between today and the day the bill was created, and only bills older than 7 days are kept.',
        columns: [
            { key: 'firstname', label: 'First name', type: 'text' },
            { key: 'lastname', label: 'Last name', type: 'text' },
            { key: 'billID', label: 'Bill #', type: 'text' },
            { key: 'bill_date', label: 'Bill date', type: 'datetime' },
            { key: 'amount_due', label: 'Amount due', type: 'money' },
            { key: 'days_outstanding', label: 'Days outstanding', type: 'text' }
        ],
        sql: `SELECT c.firstname, c.lastname, b.billID,
       b.date AS bill_date,
       b.totalcost AS amount_due,
       DATEDIFF(NOW(), b.date) AS days_outstanding
FROM Client c, ProjectOrder o, Bill b
WHERE o.clientID = c.clientID
  AND b.orderID = o.orderID
  AND b.status IN ('unpaid', 'disputed')
  AND DATEDIFF(NOW(), b.date) > 7
ORDER BY days_outstanding DESC`
    },

    'problem-customers': {
        title: '9. Problem customers',
        description: 'Clients with at least two overdue bills who never paid an overdue bill within 7 days of its due date.',
        explain: 'A bill is overdue when it is past its due date and still unpaid, or when it was paid after its due date (replaced bills are ignored). ' +
                 'The query counts each client\'s overdue bills and keeps clients with 2 or more (HAVING). ' +
                 'The NOT IN subquery removes every client who paid some bill after its due date but within 7 days of it.',
        columns: [
            { key: 'clientID', label: 'Client #', type: 'text' },
            { key: 'firstname', label: 'First name', type: 'text' },
            { key: 'lastname', label: 'Last name', type: 'text' },
            { key: 'overdue_bills', label: 'Overdue bills', type: 'text' }
        ],
        sql: `SELECT c.clientID, c.firstname, c.lastname,
       COUNT(b.billID) AS overdue_bills
FROM Client c, ProjectOrder o, Bill b
WHERE o.clientID = c.clientID
  AND b.orderID = o.orderID
  AND ( (b.status IN ('unpaid', 'disputed') AND b.due < NOW())
        OR (b.status = 'paid'
            AND (SELECT p.paydate FROM Payment p WHERE p.billID = b.billID) > b.due) )
  AND c.clientID NOT IN (SELECT o2.clientID
                         FROM ProjectOrder o2, Bill b2, Payment p2
                         WHERE b2.orderID = o2.orderID
                           AND p2.billID = b2.billID
                           AND p2.paydate > b2.due
                           AND p2.paydate <= DATE_ADD(b2.due, INTERVAL 7 DAY))
GROUP BY c.clientID, c.firstname, c.lastname
HAVING COUNT(b.billID) >= 2
ORDER BY overdue_bills DESC`
    },

    'excellent-customers': {
        title: '10. Excellent customers',
        description: 'Clients who always paid every bill within 24 hours of the bill being generated.',
        explain: 'The query lists the paid bills of each client. Two NOT IN subqueries remove clients who still have an unpaid bill ' +
                 'and clients who ever paid more than 24 hours (86,400 seconds) after the bill date. Replaced bills are never paid, ' +
                 'so they are not counted. Every client left has at least one paid bill, all paid quickly. The average time is shown in hours.',
        columns: [
            { key: 'clientID', label: 'Client #', type: 'text' },
            { key: 'firstname', label: 'First name', type: 'text' },
            { key: 'lastname', label: 'Last name', type: 'text' },
            { key: 'number_of_bills', label: 'Bills', type: 'text' },
            { key: 'total_paid', label: 'Total paid', type: 'money' },
            { key: 'avg_hours_to_pay', label: 'Average hours to pay', type: 'decimal' }
        ],
        sql: `SELECT c.clientID, c.firstname, c.lastname,
       COUNT(b.billID) AS number_of_bills,
       SUM(p.amount) AS total_paid,
       ROUND(AVG(TIMESTAMPDIFF(MINUTE, b.date, p.paydate)) / 60, 2) AS avg_hours_to_pay
FROM Client c, ProjectOrder o, Bill b, Payment p
WHERE o.clientID = c.clientID
  AND b.orderID = o.orderID
  AND p.billID = b.billID
  AND c.clientID NOT IN (SELECT o2.clientID
                         FROM ProjectOrder o2, Bill b2
                         WHERE b2.orderID = o2.orderID
                           AND b2.status IN ('unpaid', 'disputed'))
  AND c.clientID NOT IN (SELECT o3.clientID
                         FROM ProjectOrder o3, Bill b3, Payment p3
                         WHERE b3.orderID = o3.orderID
                           AND p3.billID = b3.billID
                           AND TIMESTAMPDIFF(SECOND, b3.date, p3.paydate) > 86400)
GROUP BY c.clientID, c.firstname, c.lastname
ORDER BY avg_hours_to_pay`
    }
};

module.exports = { REPORTS };
