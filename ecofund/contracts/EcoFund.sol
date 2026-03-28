// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract EcoFund {

    struct Campaign {
        uint256 id;
        address creator;
        string  title;
        string  description;
        string  category;
        string  location;
        string  milestone;
        uint256 goal;
        uint256 raised;
        uint256 spent;
        uint256 deadline;
        bool    closed;
    }

    struct SpendRecord {
        address recipient;
        uint256 amount;
        string  purpose;
        uint256 timestamp;
    }

    uint256 public campaignCount;

    mapping(uint256 => Campaign)                    public  campaigns;
    mapping(uint256 => address[])                   private donorList;
    mapping(uint256 => mapping(address => uint256)) public  donations;
    mapping(uint256 => mapping(address => bool))    private hasDonated;
    mapping(uint256 => SpendRecord[])               private spendRecords;

    event CampaignCreated(uint256 indexed id, address indexed creator, string title, uint256 goal, uint256 deadline);
    event Donated(uint256 indexed id, address indexed donor, uint256 amount);
    event FundsSpent(uint256 indexed id, address indexed recipient, uint256 amount, string purpose);
    event CampaignClosed(uint256 indexed id, uint256 refunded);
    event Refunded(uint256 indexed id, address indexed donor, uint256 amount);

    // ── WRITE ───────────────────────────────────────────────────

    function createCampaign(
        string calldata _title,
        string calldata _description,
        string calldata _category,
        string calldata _location,
        string calldata _milestone,
        uint256 _goal,
        uint256 _days
    ) external returns (uint256) {
        require(bytes(_title).length > 0, "Title required");
        require(_goal > 0,                "Goal must be > 0");
        require(_days >= 1 && _days <= 365, "Duration 1-365 days");

        campaignCount++;
        Campaign storage c = campaigns[campaignCount];
        c.id          = campaignCount;
        c.creator     = msg.sender;
        c.title       = _title;
        c.description = _description;
        c.category    = _category;
        c.location    = _location;
        c.milestone   = _milestone;
        c.goal        = _goal;
        c.deadline    = block.timestamp + (_days * 1 days);

        emit CampaignCreated(campaignCount, msg.sender, _title, _goal, c.deadline);
        return campaignCount;
    }

    function donate(uint256 _id) external payable {
        require(_id > 0 && _id <= campaignCount, "Invalid campaign");
        require(!campaigns[_id].closed,           "Campaign closed");
        require(block.timestamp < campaigns[_id].deadline, "Campaign ended");
        require(msg.value > 0,                    "Send ETH to donate");

        campaigns[_id].raised          += msg.value;
        donations[_id][msg.sender]     += msg.value;

        if (!hasDonated[_id][msg.sender]) {
            hasDonated[_id][msg.sender] = true;
            donorList[_id].push(msg.sender);
        }

        emit Donated(_id, msg.sender, msg.value);
    }

    function spendFunds(
        uint256          _id,
        address payable  _recipient,
        uint256          _amount,
        string calldata  _purpose
    ) external {
        require(_id > 0 && _id <= campaignCount,        "Invalid campaign");
        require(campaigns[_id].creator == msg.sender,   "Not creator");
        require(!campaigns[_id].closed,                 "Campaign closed");
        require(_recipient != address(0),               "Invalid recipient");
        require(bytes(_purpose).length > 0,             "Purpose required");

        Campaign storage c = campaigns[_id];
        uint256 available  = c.raised - c.spent;
        require(_amount > 0 && _amount <= available,    "Invalid amount");

        c.spent += _amount;
        spendRecords[_id].push(SpendRecord(_recipient, _amount, _purpose, block.timestamp));

        (bool ok,) = _recipient.call{value: _amount}("");
        require(ok, "Transfer failed");

        emit FundsSpent(_id, _recipient, _amount, _purpose);
    }

    function closeCampaign(uint256 _id) external {
        require(_id > 0 && _id <= campaignCount, "Invalid campaign");
        Campaign storage c = campaigns[_id];
        require(!c.closed, "Already closed");
        require(
            msg.sender == c.creator || block.timestamp >= c.deadline,
            "Not authorized"
        );

        c.closed = true;
        uint256 unspent = c.raised - c.spent;

        if (unspent > 0) {
            address[] storage donors = donorList[_id];
            for (uint256 i = 0; i < donors.length; i++) {
                address donor   = donors[i];
                uint256 donated = donations[_id][donor];
                if (donated == 0) continue;
                uint256 refund  = (donated * unspent) / c.raised;
                if (refund > 0) {
                    (bool ok,) = payable(donor).call{value: refund}("");
                    if (ok) emit Refunded(_id, donor, refund);
                }
            }
        }

        emit CampaignClosed(_id, unspent);
    }

    // ── READ ────────────────────────────────────────────────────

    function getDonors(uint256 _id) external view returns (address[] memory) {
        return donorList[_id];
    }

    function getSpends(uint256 _id) external view returns (SpendRecord[] memory) {
        return spendRecords[_id];
    }

    function getAvailable(uint256 _id) external view returns (uint256) {
        return campaigns[_id].raised - campaigns[_id].spent;
    }

    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
